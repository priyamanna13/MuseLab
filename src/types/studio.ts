import type {
  MediaAssetReference,
  ProjectCategory,
  SubmittedProjectBrief
} from './ideaMachine';

export type StudioModuleId = 'cover' | 'titles' | 'description' | 'hashtags';

export type GenerationStatus = 'idle' | 'generating' | 'completed' | 'error';

export type CoverSource =
  | 'generated-ai'
  | 'generated-placeholder'
  | 'video-frame'
  | 'custom-upload';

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

/**
 * Deterministic fingerprint covering every brief field that influences AI generation.
 * Used to detect when inputs actually changed after Edit Inputs without triggering
 * redundant regeneration on unchanged visits or when opening saved projects.
 */
export function buildBriefSignature(brief: SubmittedProjectBrief): string {
  return JSON.stringify({
    category: brief.category,
    projectName: brief.projectName.trim(),
    creativeBrief: brief.creativeBrief.trim(),
    genre: brief.genre.trim(),
    mood: brief.mood.trim(),
    targetAudience: brief.targetAudience.trim(),
    isCustomAudience: brief.isCustomAudience,
    creativeDirections: brief.creativeDirections.map((d) => d.trim()),
    otherDirection: brief.otherDirection.trim(),
    customInstructions: brief.customInstructions.trim()
  });
}

/**
 * Single source of truth for the currently active cover artwork across
 * GenerationFlowCanvas, ReleaseCdStage, and ReleaseMetadata.
 * Returns null when no cover is explicitly selected (`selectedId === null`).
 */
export function getSelectedCover(
  workspace: StudioWorkspaceState
): CoverVariation | null {
  const { variations, videoFrames, customUpload, selectedId } = workspace.cover;
  if (!selectedId) return null;
  if (customUpload && customUpload.id === selectedId) return customUpload;
  return (
    videoFrames.find((f) => f.id === selectedId) ??
    variations.find((v) => v.id === selectedId) ??
    null
  );
}
