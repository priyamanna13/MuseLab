import type { MediaAssetReference, SubmittedProjectBrief } from './ideaMachine';
import type {
  CoverVariation,
  StudioProjectContext,
  StudioWorkspaceState
} from './studio';

export interface SavedCoverVariation extends Omit<CoverVariation, 'imageUrl'> {
  /** Persisted URL for data URLs (e.g., extracted video frames). Custom uploads use customCoverBlob. */
  persistedImageUrl: string | null;
}

export interface SavedWorkspaceSnapshot {
  selectedModule: StudioWorkspaceState['selectedModule'];
  cover: {
    status: StudioWorkspaceState['cover']['status'];
    error: string | null;
    variations: SavedCoverVariation[];
    videoFrames: SavedCoverVariation[];
    customUpload: SavedCoverVariation | null;
    selectedId: string | null;
    lastUpdatedAt: string | null;
  };
  titles: StudioWorkspaceState['titles'];
  description: StudioWorkspaceState['description'];
  hashtags: StudioWorkspaceState['hashtags'];
}

export interface SavedProjectRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  brief: SubmittedProjectBrief;
  mediaBlob: Blob | null;
  customCoverBlob: Blob | null;
  workspace: SavedWorkspaceSnapshot;
}

export interface SavedProjectListItem {
  id: string;
  createdAt: string;
  updatedAt: string;
  brief: SubmittedProjectBrief;
  selectedTitle: string | null;
  coverAspect: '1:1' | '16:9' | '2:3';
  coverPreviewUrl: string | null;
  coverSource: CoverVariation['source'] | null;
  isPlaceholderCover: boolean;
}

export interface HydratedSavedProject {
  id: string;
  createdAt: string;
  updatedAt: string;
  project: StudioProjectContext;
  workspace: StudioWorkspaceState;
  mediaAsset: MediaAssetReference | null;
}
