import { useMemo } from 'react';
import { MOOD_OPTIONS } from '../../data/ideaMachineConfig';
import { formatDuration } from '../../services/mediaUploadService';
import type { StudioProjectContext } from '../../types/studio';
import './ProjectAssetsSidebar.css';

export interface ProjectAssetsSidebarProps {
  project: StudioProjectContext;
  onEditInputs: () => void;
}

export function ProjectAssetsSidebar({
  project,
  onEditInputs
}: ProjectAssetsSidebarProps) {
  const { brief, mediaAsset } = project;

  const moodMeta = useMemo(
    () =>
      MOOD_OPTIONS.find(
        (m) =>
          m.label.toLowerCase() === brief.mood.toLowerCase() ||
          m.id === brief.mood.toLowerCase()
      ) ?? null,
    [brief.mood]
  );

  const mediaUrl = mediaAsset?.objectUrl ?? null;

  return (
    <aside className="st-sidebar" aria-label="Project assets and source inputs">
      <div className="st-sidebar__header">
        <span className="st-eyebrow">Project Assets</span>
        <button
          type="button"
          className="st-sidebar__edit-link"
          onClick={onEditInputs}
        >
          Edit Inputs
        </button>
      </div>

      {/* Project Identity */}
      <section className="st-sidebar__section">
        <span className="st-sidebar__format">{brief.categoryLabel}</span>
        <h2 className="st-sidebar__project-name">{brief.projectName}</h2>
      </section>

      {/* Source Media Asset */}
      <section className="st-sidebar__section" aria-label="Uploaded media">
        <span className="st-sidebar__label">Source Media</span>
        <div className="st-media-card">
          <div className="st-media-card__meta">
            <span className="st-media-card__kind">
              {brief.media.kind === 'video' ? 'VIDEO' : 'AUDIO'} · {brief.media.extension}
            </span>
            <span className="st-media-card__name" title={brief.media.fileName}>
              {brief.media.fileName}
            </span>
            <span className="st-media-card__sub">
              {brief.media.sizeLabel}
              {brief.media.durationSeconds !== null
                ? ` · ${formatDuration(brief.media.durationSeconds)}`
                : ''}
            </span>
          </div>

          {mediaUrl ? (
            brief.media.kind === 'video' ? (
              <video
                className="st-media-card__video"
                src={mediaUrl}
                controls
                preload="metadata"
              />
            ) : (
              <audio
                className="st-media-card__audio"
                src={mediaUrl}
                controls
                preload="metadata"
              />
            )
          ) : (
            <p className="st-media-card__missing">
              Media preview unavailable in this session. Re-attach the file in Idea Machine.
            </p>
          )}
        </div>
      </section>

      {/* Genre & Mood */}
      <section className="st-sidebar__section st-sidebar__grid">
        <div>
          <span className="st-sidebar__label">Genre</span>
          <p className="st-sidebar__value">{brief.genre}</p>
        </div>
        <div>
          <span className="st-sidebar__label">Mood</span>
          <p className="st-sidebar__value st-sidebar__mood">
            {moodMeta && (
              <span
                className="st-mood-swatch"
                style={{ backgroundColor: moodMeta.accentTint }}
                aria-hidden="true"
              />
            )}
            {brief.mood}
          </p>
        </div>
      </section>

      {/* Target Audience */}
      <section className="st-sidebar__section">
        <span className="st-sidebar__label">Target Audience</span>
        <p className="st-sidebar__value">{brief.targetAudience}</p>
      </section>

      {/* Creative Direction */}
      <section className="st-sidebar__section">
        <span className="st-sidebar__label">Creative Direction</span>
        <div className="st-tag-list">
          {brief.creativeDirections.map((dir) => (
            <span key={dir} className="st-meta-tag">
              {dir}
            </span>
          ))}
        </div>
      </section>

      {/* Creative Brief */}
      <section className="st-sidebar__section">
        <span className="st-sidebar__label">Creative Brief</span>
        <p className="st-sidebar__brief">{brief.creativeBrief}</p>
      </section>

      {/* Custom Instructions (optional) */}
      {brief.customInstructions && (
        <section className="st-sidebar__section">
          <span className="st-sidebar__label">Notes &amp; Instructions</span>
          <p className="st-sidebar__brief st-sidebar__brief--muted">
            {brief.customInstructions}
          </p>
        </section>
      )}
    </aside>
  );
}

export default ProjectAssetsSidebar;
