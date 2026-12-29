import type {
  MediaAssetReference,
  ProjectCategory,
  SubmittedProjectBrief
} from './ideaMachine';

export type StudioModuleId = 'cover' | 'titles' | 'description' | 'hashtags';

export type GenerationStatus = 'idle' | 'generating' | 'completed' | 'error';

export type CoverSource = 'generated-placeholder' | 'video-frame' | 'custom-upload';

export type CoverAspect = '1:1' | '16:9' | '2:3';

export interface CoverVariation {
  id: string;
  label: string;
  source: CoverSource;
  imageUrl: string | null;
  aspect: CoverAspect;
  isPlaceholder: boolean;
  fileName?: string;
  mimeType?: string;
  frameTimeSeconds?: number | null;
  note?: string;
}

export interface CoverModuleState {
  status: GenerationStatus;
  error: string | null;
  variations: CoverVariation[];
  videoFrames: CoverVariation[];
  customUpload: CoverVariation | null;
  selectedId: string | null;
  lastUpdatedAt: string | null;
}

export interface TitleIdeaItem {
  id: string;
  text: string;
  isPlaceholder: boolean;
}

export interface TitlesModuleState {
  status: GenerationStatus;
  error: string | null;
  items: TitleIdeaItem[];
  selectedId: string | null;
  regeneratingItemId: string | null;
  lastUpdatedAt: string | null;
}

export interface TextModuleState {
  status: GenerationStatus;
  error: string | null;
  value: string;
  isPlaceholder: boolean;
  lastUpdatedAt: string | null;
}

export interface StudioProjectContext {
  brief: SubmittedProjectBrief;
  mediaAsset: MediaAssetReference | null;
}

export interface StudioWorkspaceState {
  selectedModule: StudioModuleId;
  cover: CoverModuleState;
  titles: TitlesModuleState;
  description: TextModuleState;
  hashtags: TextModuleState;
}

export interface CoverFormatCopy {
  heading: string;
  variationLabel: string;
  aspect: CoverAspect;
  supportsFrameExtract: boolean;
  uploadLabel: string;
  replaceLabel: string;
}

export const COVER_FORMAT_COPY: Record<ProjectCategory, CoverFormatCopy> = {
  music: {
    heading: 'Cover Artwork',
    variationLabel: 'Square Artwork',
    aspect: '1:1',
    supportsFrameExtract: false,
    uploadLabel: 'Upload Cover Image',
    replaceLabel: 'Replace Cover Image'
  },
  'music-video': {
    heading: 'Thumbnail / Cover Visual',
    variationLabel: 'Visual Variation',
    aspect: '16:9',
    supportsFrameExtract: true,
    uploadLabel: 'Upload Custom Thumbnail',
    replaceLabel: 'Replace Thumbnail'
  },
  'short-film': {
    heading: 'Poster / Key Art',
    variationLabel: 'Poster Concept',
    aspect: '2:3',
    supportsFrameExtract: true,
    uploadLabel: 'Upload Poster / Cover',
    replaceLabel: 'Replace Poster'
  }
};
