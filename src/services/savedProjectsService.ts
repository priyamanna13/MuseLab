import type { MediaAssetReference, SubmittedProjectBrief } from '../types/ideaMachine';
import type {
  CoverVariation,
  StudioWorkspaceState
} from '../types/studio';
import { COVER_FORMAT_COPY } from '../types/studio';
import type {
  HydratedSavedProject,
  SavedCoverVariation,
  SavedProjectListItem,
  SavedProjectRecord,
  SavedWorkspaceSnapshot
} from '../types/savedProjects';

const DB_NAME = 'muselab_studio_db';
const DB_VERSION = 1;
const STORE_NAME = 'saved_projects';

/**
 * Clean persistence contract so IndexedDB can be swapped for a remote API
 * in the future without modifying UI components.
 */
export interface SavedProjectsRepository {
  listRecords(): Promise<SavedProjectRecord[]>;
  getRecord(id: string): Promise<SavedProjectRecord | null>;
  saveRecord(record: SavedProjectRecord): Promise<SavedProjectRecord>;
  deleteRecord(id: string): Promise<void>;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not supported in this browser.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Could not open MuseLab storage.'));
  });
}

function withStore<T>(
  mode: IDBTransactionMode,
  executor: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  return openDatabase().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, mode);
        const store = tx.objectStore(STORE_NAME);
        const req = executor(store);

        req.onsuccess = () => resolve(req.result);
        req.onerror = () =>
          reject(req.error ?? new Error('Storage operation failed.'));
        tx.oncomplete = () => db.close();
        tx.onerror = () => db.close();
        tx.onabort = () => db.close();
      })
  );
}

export const indexedDbSavedProjectsRepository: SavedProjectsRepository = {
  async listRecords(): Promise<SavedProjectRecord[]> {
    const records = await withStore<SavedProjectRecord[]>('readonly', (store) =>
      store.getAll()
    );
    return (records ?? []).sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt)
    );
  },

  async getRecord(id: string): Promise<SavedProjectRecord | null> {
    const record = await withStore<SavedProjectRecord | undefined>(
      'readonly',
      (store) => store.get(id)
    );
    return record ?? null;
  },

  async saveRecord(record: SavedProjectRecord): Promise<SavedProjectRecord> {
    await withStore<IDBValidKey>('readwrite', (store) => store.put(record));
    return record;
  },

  async deleteRecord(id: string): Promise<void> {
    await withStore<undefined>('readwrite', (store) => store.delete(id));
  }
};

function toSavedCover(item: CoverVariation): SavedCoverVariation {
  const isDataUrl = Boolean(item.imageUrl?.startsWith('data:'));
  return {
    id: item.id,
    label: item.label,
    source: item.source,
    aspect: item.aspect,
    isPlaceholder: item.isPlaceholder,
    fileName: item.fileName,
    mimeType: item.mimeType,
    frameTimeSeconds: item.frameTimeSeconds,
    note: item.note,
    persistedImageUrl: isDataUrl ? item.imageUrl : null
  };
}

function toLiveCover(
  item: SavedCoverVariation,
  overrideUrl?: string | null
): CoverVariation {
  return {
    id: item.id,
    label: item.label,
    source: item.source,
    imageUrl: overrideUrl ?? item.persistedImageUrl ?? null,
    aspect: item.aspect,
    isPlaceholder: item.isPlaceholder,
    fileName: item.fileName,
    mimeType: item.mimeType,
    frameTimeSeconds: item.frameTimeSeconds,
    note: item.note
  };
}

async function fetchBlobFromObjectUrl(url: string | null): Promise<Blob | null> {
  if (!url) return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return await res.blob();
  } catch {
    return null;
  }
}

export async function createSavedProjectRecord(params: {
  existingId: string | null;
  existingCreatedAt: string | null;
  brief: SubmittedProjectBrief;
  mediaAsset: MediaAssetReference | null;
  workspace: StudioWorkspaceState;
}): Promise<SavedProjectRecord> {
  const { existingId, existingCreatedAt, brief, mediaAsset, workspace } = params;
  const now = new Date().toISOString();
  const id = existingId ?? `proj-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const mediaBlob: Blob | null = mediaAsset?.file
    ? mediaAsset.file
    : await fetchBlobFromObjectUrl(mediaAsset?.objectUrl ?? null);

  const customCoverBlob: Blob | null = workspace.cover.customUpload?.imageUrl
    ? await fetchBlobFromObjectUrl(workspace.cover.customUpload.imageUrl)
    : null;

  const snapshot: SavedWorkspaceSnapshot = {
    selectedModule: workspace.selectedModule,
    cover: {
      status: workspace.cover.status,
      error: null,
      variations: workspace.cover.variations.map(toSavedCover),
      videoFrames: workspace.cover.videoFrames.map(toSavedCover),
      customUpload: workspace.cover.customUpload
        ? toSavedCover(workspace.cover.customUpload)
        : null,
      selectedId: workspace.cover.selectedId,
      lastUpdatedAt: workspace.cover.lastUpdatedAt
    },
    titles: {
      ...workspace.titles,
      regeneratingItemId: null
    },
    description: { ...workspace.description },
    hashtags: { ...workspace.hashtags }
  };

  return {
    id,
    createdAt: existingCreatedAt ?? now,
    updatedAt: now,
    brief,
    mediaBlob,
    customCoverBlob,
    workspace: snapshot
  };
}

export function hydrateSavedProject(
  record: SavedProjectRecord
): HydratedSavedProject {
  let mediaAsset: MediaAssetReference | null = null;
  if (record.mediaBlob) {
    const file =
      record.mediaBlob instanceof File
        ? record.mediaBlob
        : new File([record.mediaBlob], record.brief.media.fileName, {
            type: record.brief.media.mimeType
          });
    mediaAsset = {
      ...record.brief.media,
      objectUrl: URL.createObjectURL(file),
      file
    };
  }

  const customCoverUrl = record.customCoverBlob
    ? URL.createObjectURL(record.customCoverBlob)
    : null;

  const hasPersistedCover = Boolean(
    record.workspace.cover.customUpload ||
      record.workspace.cover.videoFrames.length > 0 ||
      record.workspace.cover.variations.length > 0
  );
  const restoredCoverStatus =
    record.workspace.cover.status === 'error'
      ? hasPersistedCover
        ? 'completed'
        : 'idle'
      : record.workspace.cover.status;

  const workspace: StudioWorkspaceState = {
    selectedModule: record.workspace.selectedModule,
    cover: {
      status: restoredCoverStatus,
      error: null,
      variations: record.workspace.cover.variations.map((v) => toLiveCover(v)),
      videoFrames: record.workspace.cover.videoFrames.map((f) => toLiveCover(f)),
      customUpload: record.workspace.cover.customUpload
        ? toLiveCover(record.workspace.cover.customUpload, customCoverUrl)
        : null,
      selectedId: record.workspace.cover.selectedId,
      lastUpdatedAt: record.workspace.cover.lastUpdatedAt
    },
    titles: {
      ...record.workspace.titles,
      regeneratingItemId: null
    },
    description: { ...record.workspace.description },
    hashtags: { ...record.workspace.hashtags }
  };

  return {
    id: record.id,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    project: {
      brief: record.brief,
      mediaAsset
    },
    workspace,
    mediaAsset
  };
}

export function buildSavedProjectListItem(
  record: SavedProjectRecord
): { item: SavedProjectListItem; createdObjectUrl: string | null } {
  const { selectedId, customUpload, videoFrames, variations } =
    record.workspace.cover;

  const selectedCustom =
    customUpload && selectedId === customUpload.id ? customUpload : null;
  const selectedFrame =
    selectedId ? videoFrames.find((f) => f.id === selectedId) ?? null : null;
  const selectedVariation =
    selectedId ? variations.find((v) => v.id === selectedId) ?? null : null;

  let coverPreviewUrl: string | null = null;
  let createdObjectUrl: string | null = null;
  let coverSource: CoverVariation['source'] | null = null;
  let isPlaceholderCover = false;

  if (selectedCustom && record.customCoverBlob) {
    createdObjectUrl = URL.createObjectURL(record.customCoverBlob);
    coverPreviewUrl = createdObjectUrl;
    coverSource = 'custom-upload';
  } else if (selectedFrame?.persistedImageUrl) {
    coverPreviewUrl = selectedFrame.persistedImageUrl;
    coverSource = 'video-frame';
  } else if (selectedVariation) {
    coverPreviewUrl = selectedVariation.persistedImageUrl;
    coverSource = selectedVariation.source;
    isPlaceholderCover = selectedVariation.isPlaceholder;
  } else if (customUpload && record.customCoverBlob) {
    createdObjectUrl = URL.createObjectURL(record.customCoverBlob);
    coverPreviewUrl = createdObjectUrl;
    coverSource = 'custom-upload';
  } else if (videoFrames[0]?.persistedImageUrl) {
    coverPreviewUrl = videoFrames[0].persistedImageUrl;
    coverSource = 'video-frame';
  }

  const selectedTitle =
    record.workspace.titles.items.find(
      (t) => t.id === record.workspace.titles.selectedId
    )?.text ??
    record.workspace.titles.items[0]?.text ??
    null;

  return {
    item: {
      id: record.id,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      brief: record.brief,
      selectedTitle,
      coverAspect: COVER_FORMAT_COPY[record.brief.category].aspect,
      coverPreviewUrl,
      coverSource,
      isPlaceholderCover
    },
    createdObjectUrl
  };
}
