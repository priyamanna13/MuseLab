import { useMemo } from 'react';
import { formatDuration } from '../../services/mediaUploadService';
import type {
  CoverVariation,
  StudioModuleId,
  StudioProjectContext,
  StudioWorkspaceState
} from '../../types/studio';
import { COVER_FORMAT_COPY } from '../../types/studio';
import './StudioPreviewPanel.css';

export interface StudioPreviewPanelProps {
  project: StudioProjectContext;
  workspace: StudioWorkspaceState;
  onSelectModule: (moduleId: StudioModuleId) => void;
  onCopyText: (label: string, text: string) => void;
}

function getSelectedCover(workspace: StudioWorkspaceState): CoverVariation | null {
  const { variations, videoFrames, customUpload, selectedId } = workspace.cover;
  if (!selectedId) return null;
  if (customUpload && customUpload.id === selectedId) return customUpload;
  return (
    videoFrames.find((f) => f.id === selectedId) ??
    variations.find((v) => v.id === selectedId) ??
    null
  );
}

export function StudioPreviewPanel({
  project,
  workspace,
  onSelectModule,
  onCopyText
}: StudioPreviewPanelProps) {
  const { brief } = project;
  const { titles, description, hashtags } = workspace;
  const formatCopy = COVER_FORMAT_COPY[brief.category];

  const selectedCover = useMemo(() => getSelectedCover(workspace), [workspace]);

  const selectedTitle = useMemo(() => {
    if (titles.selectedId) {
      return titles.items.find((t) => t.id === titles.selectedId) ?? null;
    }
    return titles.items[0] ?? null;
  }, [titles.items, titles.selectedId]);

  const hashtagList = useMemo(
    () =>
      hashtags.value
        .split(/\s+/)
        .map((t) => t.trim())
        .filter(Boolean),
    [hashtags.value]
  );

  const assembledPackageText = useMemo(() => {
    const parts: string[] = [];
    parts.push(selectedTitle ? selectedTitle.text : brief.projectName);
    if (description.value.trim()) parts.push(description.value.trim());
    if (hashtags.value.trim()) parts.push(hashtags.value.trim());
    return parts.join('\n\n');
  }, [brief.projectName, description.value, hashtags.value, selectedTitle]);

  const isFilm = brief.category === 'short-film';
  const isVideo = brief.category === 'music-video';

  const mediaAspectClass = isFilm
    ? 'is-poster'
    : isVideo
      ? 'is-wide'
      : 'is-square';

  const durationText =
    brief.media.durationSeconds !== null
      ? formatDuration(brief.media.durationSeconds)
      : null;

  const isAssembling =
    workspace.cover.status === 'generating' ||
    workspace.titles.status === 'generating' ||
    workspace.description.status === 'generating' ||
    workspace.hashtags.status === 'generating';

  const hasAnyPlaceholder =
    Boolean(selectedCover?.isPlaceholder) ||
    Boolean(selectedTitle?.isPlaceholder) ||
    (Boolean(description.value) && description.isPlaceholder) ||
    (Boolean(hashtags.value) && hashtags.isPlaceholder);

  return (
    <section
      className={`st-final-preview is-${brief.category}`}
      aria-label="Final promotional preview"
    >
      <header className="st-fp__header">
        <div>
          <span className="st-fp__stage-tag">Final Output</span>
          <h2 className="st-fp__heading">
            {isFilm
              ? 'Film Promotional Sheet'
              : isVideo
                ? 'Video Release Package'
                : 'Music Release Package'}
          </h2>
        </div>
        {isAssembling ? (
          <span className="st-fp__pill is-live">Assembling…</span>
        ) : hasAnyPlaceholder ? (
          <span className="st-fp__pill">Draft Preview</span>
        ) : (
          <span className="st-fp__pill is-ready">Ready</span>
        )}
      </header>

      <div className={`st-fp__canvas is-${brief.category}`}>
        {/* Cover / Poster / Thumbnail Hero */}
        <button
          type="button"
          className={`st-fp__artwork ${mediaAspectClass}`}
          onClick={() => onSelectModule('cover')}
          aria-label="Edit selected cover artwork"
        >
          {selectedCover?.imageUrl ? (
            <img
              src={selectedCover.imageUrl}
              alt={selectedCover.label}
              className="st-fp__artwork-img"
            />
          ) : selectedCover ? (
            <span className="st-fp__artwork-empty is-chosen">
              <span className="st-fp__artwork-kicker">
                {selectedCover.isPlaceholder ? 'Placeholder Cover' : selectedCover.label}
              </span>
              <strong>{selectedCover.label}</strong>
              <span className="st-fp__artwork-sub">
                {selectedCover.aspect} · Selected for release
              </span>
            </span>
          ) : (
            <span className="st-fp__artwork-empty">
              <span className="st-fp__artwork-kicker">{formatCopy.aspect}</span>
              <strong>Select a cover visual</strong>
              <span className="st-fp__artwork-sub">
                Choose one of the 3 variations, capture a frame, or upload your own.
              </span>
            </span>
          )}

          {isVideo && durationText && (
            <span className="st-fp__duration">{durationText}</span>
          )}
        </button>

        {/* Assembled Copy */}
        <div className="st-fp__content">
          {isFilm && (
            <span className="st-fp__billing">
              {brief.genre.toUpperCase()} · {brief.mood.toUpperCase()} · {brief.targetAudience.toUpperCase()}
            </span>
          )}

          <button
            type="button"
            className="st-fp__title-btn"
            onClick={() => onSelectModule('titles')}
          >
            {titles.status === 'generating' && !selectedTitle ? (
              <span className="st-fp__pending">Generating title ideas…</span>
            ) : (
              <h3 className="st-fp__title">
                {selectedTitle ? selectedTitle.text : brief.projectName}
              </h3>
            )}
          </button>

          <p className="st-fp__byline">
            {brief.projectName} · {brief.categoryLabel}
            {!isFilm && ` · ${brief.genre}`}
            {durationText && !isVideo ? ` · ${durationText}` : ''}
          </p>

          <button
            type="button"
            className="st-fp__desc-btn"
            onClick={() => onSelectModule('description')}
          >
            {description.status === 'generating' && !description.value ? (
              <span className="st-fp__pending">Drafting promotional description…</span>
            ) : description.value.trim() ? (
              <p className="st-fp__description">{description.value}</p>
            ) : (
              <p className="st-fp__description is-muted">
                No promotional description yet.
              </p>
            )}
          </button>

          <button
            type="button"
            className="st-fp__tags-btn"
            onClick={() => onSelectModule('hashtags')}
          >
            {hashtags.status === 'generating' && hashtagList.length === 0 ? (
              <span className="st-fp__pending">Generating hashtags…</span>
            ) : hashtagList.length > 0 ? (
              <span className="st-fp__hashtags">
                {hashtagList.map((tag, idx) => (
                  <span key={`${tag}-${idx}`} className="st-fp__tag">
                    {tag}
                  </span>
                ))}
              </span>
            ) : (
              <span className="st-fp__description is-muted">No hashtags yet.</span>
            )}
          </button>
        </div>
      </div>

      <footer className="st-fp__footer">
        <button
          type="button"
          className="st-fp__copy-all"
          disabled={!assembledPackageText.trim()}
          onClick={() => onCopyText('Promotional package', assembledPackageText)}
        >
          Copy Full Package
        </button>
        {selectedCover && (
          <span className="st-fp__source-note">
            Cover:{' '}
            {selectedCover.source === 'custom-upload'
              ? 'Custom Upload'
              : selectedCover.source === 'video-frame'
                ? 'Video Frame'
                : selectedCover.source === 'generated-ai' &&
                    !selectedCover.isPlaceholder
                  ? 'AI Generated'
                  : 'Placeholder Variation'}
          </span>
        )}
      </footer>
    </section>
  );
}

export default StudioPreviewPanel;
