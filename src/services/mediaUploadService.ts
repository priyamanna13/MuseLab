import type {
  MediaAssetReference,
  MediaKind,
  ProjectCategory
} from '../types/ideaMachine';

export interface CategoryMediaRules {
  kind: MediaKind;
  label: string;
  extensions: string[];
  mimeTypes: string[];
  accept: string;
  maxSizeBytes: number;
}

const MB = 1024 * 1024;

export const MEDIA_RULES_BY_CATEGORY: Record<ProjectCategory, CategoryMediaRules> = {
  music: {
    kind: 'audio',
    label: 'Audio',
    extensions: ['mp3', 'wav', 'm4a', 'flac', 'aac', 'ogg'],
    mimeTypes: [
      'audio/mpeg',
      'audio/mp3',
      'audio/wav',
      'audio/x-wav',
      'audio/wave',
      'audio/mp4',
      'audio/x-m4a',
      'audio/m4a',
      'audio/flac',
      'audio/x-flac',
      'audio/aac',
      'audio/ogg'
    ],
    accept: '.mp3,.wav,.m4a,.flac,.aac,.ogg,audio/*',
    maxSizeBytes: 150 * MB
  },
  'music-video': {
    kind: 'video',
    label: 'Video',
    extensions: ['mp4', 'mov', 'webm', 'mkv'],
    mimeTypes: [
      'video/mp4',
      'video/quicktime',
      'video/webm',
      'video/x-matroska',
      'video/matroska'
    ],
    accept: '.mp4,.mov,.webm,.mkv,video/*',
    maxSizeBytes: 500 * MB
  },
  'short-film': {
    kind: 'video',
    label: 'Video',
    extensions: ['mp4', 'mov', 'webm', 'mkv'],
    mimeTypes: [
      'video/mp4',
      'video/quicktime',
      'video/webm',
      'video/x-matroska',
      'video/matroska'
    ],
    accept: '.mp4,.mov,.webm,.mkv,video/*',
    maxSizeBytes: 750 * MB
  }
};

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(mb >= 100 ? 0 : 1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

export function getFileExtension(fileName: string): string {
  const parts = fileName.split('.');
  if (parts.length < 2) return '';
  return parts[parts.length - 1].toLowerCase();
}

export function formatDuration(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) return '--:--';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export interface MediaValidationResult {
  valid: boolean;
  extension: string;
  kind: MediaKind;
  error?: string;
}

export function validateMediaFile(
  file: Pick<File, 'name' | 'type' | 'size'>,
  category: ProjectCategory
): MediaValidationResult {
  const rules = MEDIA_RULES_BY_CATEGORY[category];
  const ext = getFileExtension(file.name);
  const mime = (file.type || '').toLowerCase();

  const extAllowed = ext.length > 0 && rules.extensions.includes(ext);
  const mimeAllowed = mime.length > 0 && rules.mimeTypes.includes(mime);

  if (!extAllowed && !mimeAllowed) {
    return {
      valid: false,
      extension: ext || 'unknown',
      kind: rules.kind,
      error: `Unsupported file format. Accepted for ${rules.label.toLowerCase()}: ${rules.extensions
        .map((e) => e.toUpperCase())
        .join(', ')}.`
    };
  }

  if (file.size <= 0) {
    return {
      valid: false,
      extension: ext,
      kind: rules.kind,
      error: 'The selected file appears to be empty.'
    };
  }

  if (file.size > rules.maxSizeBytes) {
    return {
      valid: false,
      extension: ext,
      kind: rules.kind,
      error: `File exceeds the ${formatFileSize(rules.maxSizeBytes)} limit for this format.`
    };
  }

  return {
    valid: true,
    extension: ext || mime.split('/')[1] || rules.kind,
    kind: rules.kind
  };
}

/**
 * Clean service contract ready to be swapped for a real multipart/presigned
 * backend upload implementation without changing UI components.
 */
export interface MediaUploadService {
  prepare(file: File, category: ProjectCategory): Promise<MediaAssetReference>;
  release(asset: MediaAssetReference | null): void;
}

function readMediaDuration(objectUrl: string, kind: MediaKind): Promise<number | null> {
  return new Promise((resolve) => {
    const el = document.createElement(kind);
    el.preload = 'metadata';
    const cleanup = () => {
      el.removeAttribute('src');
      el.load();
    };
    const timer = window.setTimeout(() => {
      cleanup();
      resolve(null);
    }, 3000);

    el.onloadedmetadata = () => {
      window.clearTimeout(timer);
      const d = Number.isFinite(el.duration) ? el.duration : null;
      cleanup();
      resolve(d);
    };
    el.onerror = () => {
      window.clearTimeout(timer);
      cleanup();
      resolve(null);
    };
    el.src = objectUrl;
  });
}

export const localMediaUploadService: MediaUploadService = {
  async prepare(file: File, category: ProjectCategory): Promise<MediaAssetReference> {
    const validation = validateMediaFile(file, category);
    if (!validation.valid) {
      throw new Error(validation.error ?? 'Invalid media file.');
    }

    const objectUrl = URL.createObjectURL(file);
    const durationSeconds = await readMediaDuration(objectUrl, validation.kind);

    return {
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      fileName: file.name,
      extension: validation.extension.toUpperCase(),
      mimeType: file.type || `${validation.kind}/${validation.extension}`,
      sizeBytes: file.size,
      sizeLabel: formatFileSize(file.size),
      kind: validation.kind,
      objectUrl,
      durationSeconds,
      storageMode: 'local-browser',
      status: 'local-ready',
      file
    };
  },

  release(asset: MediaAssetReference | null) {
    if (asset?.objectUrl) {
      URL.revokeObjectURL(asset.objectUrl);
    }
  }
};
