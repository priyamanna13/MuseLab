import { useCallback, useMemo, useRef, useState } from 'react';
import logoAsset from '../../assets/muselab-logo.png';
import { formatDuration } from '../../services/mediaUploadService';
import type {
  CoverVariation,
  StudioProjectContext,
  StudioWorkspaceState
} from '../../types/studio';
import { getSelectedCover } from '../../types/studio';
import './ReleaseCdStage.css';

export interface ReleaseCdStageProps {
  project: StudioProjectContext;
  workspace: StudioWorkspaceState;
  onJumpToCoverControls: () => void;
}

function getCoverSourceLabel(cover: CoverVariation | null): string {
  if (!cover) return 'No Cover Selected';
  if (cover.source === 'custom-upload') return 'Custom Upload';
  if (cover.source === 'video-frame') return 'Video Frame';
  if (cover.source === 'generated-ai' && !cover.isPlaceholder) return 'AI Generated';
  return 'Placeholder Variation';
}

function slugifyFileName(raw: string): string {
  return (
    raw
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'muselab-cover'
  );
}

/**
 * Signature Studio centerpiece: a realistic square (1:1) physical album sleeve
 * with an emerging polycarbonate CD disc resting ~36% out (gliding to ~44% on
 * hover/focus/toggle). Built strictly with layered CSS/SVG — zero extra WebGL context.
 */
export function ReleaseCdStage({
  project,
  workspace,
  onJumpToCoverControls
}: ReleaseCdStageProps) {
  const { brief } = project;
  const stageRef = useRef<HTMLDivElement>(null);
  const [isDiscExtended, setIsDiscExtended] = useState(false);

  const activeCover = useMemo(() => getSelectedCover(workspace), [workspace]);

  const activeTitle = useMemo(() => {
    const { items, selectedId } = workspace.titles;
    if (selectedId) {
      return items.find((t) => t.id === selectedId)?.text ?? brief.projectName;
    }
    return items[0]?.text ?? brief.projectName;
  }, [brief.projectName, workspace.titles]);

  const sourceLabel = getCoverSourceLabel(activeCover);
  const isGeneratingCover = workspace.cover.status === 'generating';
  const durationLabel =
    brief.media.durationSeconds !== null
      ? formatDuration(brief.media.durationSeconds)
      : null;

  const isCroppedAspect =
    Boolean(activeCover?.imageUrl) &&
    (activeCover?.aspect === '16:9' || activeCover?.aspect === '2:3');

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const px = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1);
    const py = Math.min(Math.max((e.clientY - rect.top) / rect.height, 0), 1);
    const ry = (px - 0.5) * 4.2;
    const rx = (0.5 - py) * 3.4;
    const angle = (px - 0.5) * 48;

    stageRef.current.style.setProperty('--cd-rx', `${rx.toFixed(2)}deg`);
    stageRef.current.style.setProperty('--cd-ry', `${ry.toFixed(2)}deg`);
    stageRef.current.style.setProperty('--cd-sheen-rot', `${angle.toFixed(1)}deg`);
  }, []);

  const handlePointerLeave = useCallback(() => {
    if (!stageRef.current) return;
    stageRef.current.style.setProperty('--cd-rx', '0deg');
    stageRef.current.style.setProperty('--cd-ry', '0deg');
    stageRef.current.style.setProperty('--cd-sheen-rot', '0deg');
  }, []);

  const downloadFileName = `${slugifyFileName(brief.projectName)}-cover.${
    activeCover?.mimeType?.includes('png')
      ? 'png'
      : activeCover?.mimeType?.includes('webp')
        ? 'webp'
        : 'jpg'
  }`;

  return (
    <section
      className={`rcd-stage${isDiscExtended ? ' is-extended' : ''}${
        isGeneratingCover ? ' is-generating' : ''
      }`}
      aria-label="Physical album release centerpiece"
    >
      {/* Restrained studio ambient backdrop tinted subtly by the active cover */}
      <div className="rcd-ambient" aria-hidden="true">
        {activeCover?.imageUrl && (
          <img
            src={activeCover.imageUrl}
            alt=""
            className="rcd-ambient__img"
            draggable={false}
          />
        )}
        <div className="rcd-ambient__vignette" />
      </div>

      {/* Physical Album Sleeve + Emerging Polycarbonate CD */}
      <div
        ref={stageRef}
        className="rcd-assembly-wrap"
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
      >
        <div className="rcd-assembly">
          {/* Emerging CD Disc (behind sleeve) */}
          <button
            type="button"
            className="rcd-disc-btn"
            aria-pressed={isDiscExtended}
            aria-label={isDiscExtended ? 'Slide CD back into sleeve' : 'Slide CD further out to inspect'}
            onClick={() => setIsDiscExtended((prev) => !prev)}
          >
            <span className="rcd-disc" aria-hidden="true">
              <span className="rcd-disc__grooves" />
              <span className="rcd-disc__sheen" />
              <span className="rcd-disc__iridescence" />
              <span className="rcd-disc__sleeve-shadow" />
              <span className="rcd-disc__label">
                <img
                  src={logoAsset}
                  alt=""
                  className="rcd-disc__logo"
                  draggable={false}
                />
                <span className="rcd-disc__label-title">{brief.projectName}</span>
                <span className="rcd-disc__label-meta">
                  {brief.categoryLabel}
                </span>
              </span>
              <span className="rcd-disc__collar" />
              <span className="rcd-disc__hole" />
              <span className="rcd-disc__rim" />
            </span>
          </button>

          {/* Square (1:1) Physical Album Sleeve */}
          <button
            type="button"
            className="rcd-sleeve"
            onClick={onJumpToCoverControls}
            aria-label="Open cover artwork controls"
          >
            {activeCover?.imageUrl ? (
              <img
                src={activeCover.imageUrl}
                alt={`${brief.projectName} — ${sourceLabel}`}
                width={720}
                height={720}
                className="rcd-sleeve__img"
                draggable={false}
              />
            ) : (
              <span className="rcd-sleeve__blank">
                <span className="rcd-sleeve__blank-brand">
                  <img src={logoAsset} alt="" className="rcd-sleeve__blank-logo" draggable={false} />
                </span>
                <span className="rcd-sleeve__blank-title">{brief.projectName}</span>
                <span className="rcd-sleeve__blank-meta">
                  {brief.categoryLabel} · {brief.genre} · {brief.mood}
                </span>
                <span className="rcd-sleeve__blank-status">
                  {isGeneratingCover
                    ? 'Preparing artwork…'
                    : workspace.cover.status === 'error'
                      ? 'Add cover below'
                      : 'Matte sleeve preview'}
                </span>
              </span>
            )}

            {/* Physical cardstock lighting & fold details */}
            <span className="rcd-sleeve__spine" aria-hidden="true" />
            <span className="rcd-sleeve__sheen" aria-hidden="true" />
            <span className="rcd-sleeve__opening" aria-hidden="true" />
          </button>

          {/* Grounded studio table shadow */}
          <span className="rcd-shadow" aria-hidden="true" />
        </div>
      </div>

      {/* Release Identity & Quiet Actions */}
      <div className="rcd-meta">
        <h1 className="rcd-meta__title">{activeTitle}</h1>

        <p className="rcd-meta__byline">
          <span>{brief.projectName}</span>
          <span aria-hidden="true">·</span>
          <span>{brief.categoryLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{brief.genre}</span>
          <span aria-hidden="true">·</span>
          <span>{brief.mood}</span>
          {durationLabel && (
            <>
              <span aria-hidden="true">·</span>
              <span className="rcd-meta__duration">{durationLabel}</span>
            </>
          )}
        </p>

        <div className="rcd-actions">
          <span
            className={`rcd-source-pill${
              activeCover?.source === 'generated-ai' && !activeCover.isPlaceholder
                ? ' is-ai'
                : ''
            }${!activeCover ? ' is-empty' : ''}`}
          >
            {sourceLabel}
            {isCroppedAspect ? ` · ${activeCover?.aspect} fitted` : ''}
          </span>

          <button
            type="button"
            className="rcd-action-btn"
            onClick={onJumpToCoverControls}
          >
            Cover Controls
          </button>

          <button
            type="button"
            className="rcd-action-btn"
            aria-pressed={isDiscExtended}
            onClick={() => setIsDiscExtended((prev) => !prev)}
          >
            {isDiscExtended ? 'Tuck Disc' : 'Inspect Disc'}
          </button>

          {activeCover?.imageUrl && (
            <a
              className="rcd-action-btn is-primary"
              href={activeCover.imageUrl}
              download={downloadFileName}
            >
              Download Cover
            </a>
          )}
        </div>
      </div>
    </section>
  );
}

export default ReleaseCdStage;
