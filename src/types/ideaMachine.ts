export type ProjectCategory = 'music' | 'music-video' | 'short-film';

export type MediaKind = 'audio' | 'video';

export type MediaUploadStatus =
  | 'empty'
  | 'dragging'
  | 'validating'
  | 'processing'
  | 'completed'
  | 'error';

export interface MediaAssetReference {
  id: string;
  fileName: string;
  extension: string;
  mimeType: string;
  sizeBytes: number;
  sizeLabel: string;
  kind: MediaKind;
  objectUrl: string;
  durationSeconds: number | null;
  storageMode: 'local-browser';
  status: 'local-ready';
  /** Underlying File handle kept in memory for the future Studio/upload API */
  file: File;
}

export interface SubmittedMediaMetadata {
  id: string;
  fileName: string;
  extension: string;
  mimeType: string;
  sizeBytes: number;
  sizeLabel: string;
  kind: MediaKind;
  durationSeconds: number | null;
  storageMode: 'local-browser';
  status: 'local-ready';
}

export interface CategoryOption {
  id: ProjectCategory;
  label: string;
  subtitle: string;
  image: string;
  alt: string;
}

export interface GenreOption {
  id: string;
  label: string;
}

export interface MoodOption {
  id: string;
  label: string;
  tone: string;
  accentTint: string;
  image: string;
  alt: string;
}

export interface AudienceOption {
  id: string;
  label: string;
  description: string;
}

export interface CreativeDirectionOption {
  id: string;
  label: string;
}

export interface IdeaMachineFormState {
  category: ProjectCategory | null;
  mediaAsset: MediaAssetReference | null;
  projectName: string;
  creativeBrief: string;
  genre: string | null;
  genres: string[];
  customGenre: string;
  mood: string | null;
  customMood: string;
  targetAudience: string | null;
  customAudience: string;
  creativeDirections: string[];
  otherDirection: string;
  customInstructions: string;
}

export interface SubmittedProjectBrief {
  schemaVersion: '2.1';
  submittedAt: string;
  category: ProjectCategory;
  categoryLabel: string;
  media: SubmittedMediaMetadata;
  projectName: string;
  creativeBrief: string;
  genre: string;
  mood: string;
  targetAudience: string;
  isCustomAudience: boolean;
  creativeDirections: string[];
  otherDirection: string;
  customInstructions: string;
}

export type BriefSectionId =
  | 'category'
  | 'media'
  | 'projectName'
  | 'creativeBrief'
  | 'genre'
  | 'mood'
  | 'audience'
  | 'direction';
