import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState
} from 'react';
import type {
  GenerationStatus,
  StudioModuleId,
  StudioProjectContext,
  StudioWorkspaceState
} from '../../types/studio';
import {
  buildBriefSignature,
  COVER_FORMAT_COPY,
  getSelectedCover
} from '../../types/studio';
import './GenerationFlowCanvas.css';

export interface GenerationFlowCanvasProps {
  project: StudioProjectContext;
  workspace: StudioWorkspaceState;
  onRetryModule: (moduleId: StudioModuleId) => void;
  onJumpToCoverControls: () => void;
  onOpenBriefDrawer: () => void;
}

type FlowVisualState = 'idle' | 'generating' | 'completed' | 'error';

type OriginEmblemKind = 'music' | 'music-video' | 'short-film' | 'generic';

interface FlowStreamMeta {
  id: StudioModuleId;
  label: string;
  state: FlowVisualState;
  statusText: string;
  error: string | null;
  isQuotaError: boolean;
  isPlaceholder: boolean;
}

interface NetworkGeometry {
  width: number;
  height: number;
  origin: { x: number; y: number };
  targets: Record<StudioModuleId, { x: number; y: number; path: string }>;
}

const STREAM_ORDER: StudioModuleId[] = [
  'cover',
  'titles',
  'description',
  'hashtags'
];

// 4 clean, bold cinema reel cutouts — instantly readable at 68–88px
const REEL_CUTOUT_ANGLES = [0, 90, 180, 270];

function isSettled(status: GenerationStatus): boolean {
  return status === 'completed' || status === 'error';
}

/**
 * Classifies genuine quota / billing / rate-limit failures only.
 * Never treats generic "unavailable" (503 / network / config) errors as quota exhaustion.
 */
function isQuotaMessage(msg: string | null): boolean {
  if (!msg) return false;
  return /quota|billing|rate.?limit|429|resource_exhausted/i.test(msg);
}

/**
 * Resolves the Origin Emblem strictly from the canonical project format field (`brief.category`).
 * Never infers format from genre, mood, or project name.
 */
function resolveOriginEmblemKind(category?: string | null): OriginEmblemKind {
  const normalized = (category ?? '').trim().toLowerCase();
  if (normalized === 'music') return 'music';
  if (normalized === 'music-video') return 'music-video';
  if (normalized === 'short-film' || normalized === 'film') return 'short-film';
  return 'generic';
}

function getCoverStatusText(
  workspace: StudioWorkspaceState,
  state: FlowVisualState
): string {
  const { cover } = workspace;
  if (state === 'generating') return 'Exposing artwork…';
  if (state === 'error') {
    return isQuotaMessage(cover.error)
      ? 'Quota reached'
      : 'Generation failed';
  }
  if (state === 'idle') return 'Standby';

  const active = getSelectedCover(workspace);
  if (active?.source === 'custom-upload') return 'Custom cover';
  if (active?.source === 'video-frame') return 'Video frame';
  if (active?.source === 'generated-ai' && !active.isPlaceholder) {
    return `${cover.variations.length} variation${cover.variations.length === 1 ? '' : 's'}`;
  }
  if (cover.variations.some((v) => v.isPlaceholder) && active?.isPlaceholder) {
    return 'Placeholder';
  }
  if (!active) return 'No cover selected';
  return 'Ready';
}

function parseHashtags(raw: string): string[] {
  const tokens = raw
    .split(/[\s,]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const token of tokens) {
    const normalized = token.startsWith('#') ? token : `#${token}`;
    const key = normalized.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(normalized);
    }
  }
  return out;
}

function getWordCount(raw: string): number {
  const cleaned = raw
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => Boolean(l) && !/^\[development placeholder/i.test(l))
    .join(' ');
  return cleaned ? cleaned.split(/\s+/).length : 0;
}

function buildOrganicPath(
  ox: number,
  oy: number,
  tx: number,
  ty: number,
  streamId: StudioModuleId,
  gutterY?: number
): string {
  const dx = Math.max(20, tx - ox);

  // Col-1 streams receive direct monotonic S-curves from the origin port
  if (streamId === 'cover' || streamId === 'description') {
    const c1x = ox + dx * 0.44;
    const c2x = ox + dx * 0.58;
    return `M ${ox} ${oy} C ${c1x} ${oy}, ${c2x} ${ty}, ${tx} ${ty}`;
  }

  // Col-2 streams (`titles`, `hashtags`) glide smoothly along open horizontal channels
  // above Row 1 / between Row 1 and Row 2 so lines never cross through Col-1 text.
  const busY = gutterY ?? (streamId === 'titles' ? Math.max(8, ty - 28) : oy);
  const entryX = Math.min(ox + 34, ox + dx * 0.16);
  const exitX = Math.max(tx - 26, ox + dx * 0.86);
  return [
    `M ${ox} ${oy}`,
    `C ${entryX} ${oy}, ${entryX} ${busY}, ${entryX + 26} ${busY}`,
    `L ${exitX} ${busY}`,
    `C ${exitX + 14} ${busY}, ${exitX + 14} ${ty}, ${tx} ${ty}`
  ].join(' ');
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

function OriginEmblemArtwork({ kind }: { kind: OriginEmblemKind }) {
  if (kind === 'music' || kind === 'music-video') {
    const isVideo = kind === 'music-video';
    return (
      <g className={`lcp-emblem-art lcp-emblem-art--${kind}`}>
        {/* Stationary minimal corner viewfinder marks for Music Video */}
        {isVideo && (
          <g className="lcp-emblem-cinema-frame">
            <path d="M 21 32 L 21 26 L 27 26" />
            <path d="M 67 32 L 67 26 L 61 26" />
            <path d="M 21 56 L 21 62 L 27 62" />
            <path d="M 67 56 L 67 62 L 61 62" />
          </g>
        )}

        {/* Gently rotating vinyl record */}
        <g className="lcp-emblem-rotor lcp-emblem-rotor--vinyl">
          <circle cx="44" cy="44" r="19" className="lcp-vinyl-body" />
          <circle cx="44" cy="44" r="15.5" className="lcp-vinyl-groove" />
          <circle cx="44" cy="44" r="12" className="lcp-vinyl-groove" />
          {/* Opposite sheen arcs make gentle rotation visually legible */}
          <path d="M 30.8 39 A 14 14 0 0 1 39 30.8" className="lcp-vinyl-sheen" />
          <path d="M 57.2 49 A 14 14 0 0 1 49 57.2" className="lcp-vinyl-sheen" />
          <circle cx="44" cy="44" r="6.8" className="lcp-vinyl-label" />
          {isVideo ? (
            <path d="M 42.5 41.7 L 46.8 44 L 42.5 46.3 Z" className="lcp-vinyl-play-mark" />
          ) : (
            <circle cx="44" cy="44" r="2.1" className="lcp-vinyl-hole" />
          )}
        </g>
      </g>
    );
  }

  if (kind === 'short-film') {
    // Simplified, bold 4-cutout classic cinema film reel — clean and readable at 68–88px
    return (
      <g className="lcp-emblem-art lcp-emblem-art--short-film">
        <g className="lcp-emblem-rotor lcp-emblem-rotor--reel">
          <circle cx="44" cy="44" r="19" className="lcp-reel-body" />
          {REEL_CUTOUT_ANGLES.map((deg) => {
            const rad = ((deg - 45) * Math.PI) / 180;
            const cx = Number((44 + Math.cos(rad) * 10.2).toFixed(2));
            const cy = Number((44 + Math.sin(rad) * 10.2).toFixed(2));
            return (
              <circle
                key={deg}
                cx={cx}
                cy={cy}
                r="4.7"
                className="lcp-reel-hole"
              />
            );
          })}
          <circle cx="44" cy="44" r="3.4" className="lcp-reel-hub" />
          <circle cx="44" cy="44" r="1.4" className="lcp-reel-spindle" />
        </g>
      </g>
    );
  }

  // Minimal generic creative emblem for unsupported or missing formats
  return (
    <g className="lcp-emblem-art lcp-emblem-art--generic">
      <g className="lcp-emblem-rotor lcp-emblem-rotor--generic">
        <path
          d="M 44 27 L 48.2 39.8 L 61 44 L 48.2 48.2 L 44 61 L 39.8 48.2 L 27 44 L 39.8 39.8 Z"
          className="lcp-generic-star"
        />
      </g>
      <circle cx="44" cy="44" r="2.4" className="lcp-generic-core" />
    </g>
  );
}

/**
 * Living Creative Pipeline — compact, state-honest visualization of an idea
 * branching into Visual, Titles, Description, and Hashtags.
 *
 * Behaviour contract:
 * - Auto-expands whenever any stream starts generating or fails.
 * - Auto-collapses into the compact status ribbon once all 4 streams succeed,
 *   letting the physical CD centerpiece take focus.
 * - Manual Hide/Show takes effect immediately even while generating, with zero
 *   queued or delayed state changes.
 */
export function GenerationFlowCanvas({
  project,
  workspace,
  onRetryModule,
  onJumpToCoverControls,
  onOpenBriefDrawer
}: GenerationFlowCanvasProps) {
  const { brief } = project;
  const { cover, titles, description, hashtags } = workspace;
  const formatCopy = COVER_FORMAT_COPY[brief.category];
  const prefersReducedMotion = usePrefersReducedMotion();

  const reactId = useId().replace(/:/g, '');
  const panelId = `lcp-panel-${reactId}`;
  const gradCoverId = `lcp-grad-cover-${reactId}`;
  const softGlowId = `lcp-soft-glow-${reactId}`;

  const projectKey = useMemo(() => buildBriefSignature(brief), [brief]);

  const isTitlesActive =
    titles.status === 'generating' || Boolean(titles.regeneratingItemId);

  const streams = useMemo<FlowStreamMeta[]>(() => {
    const coverState: FlowVisualState = cover.status;
    const titlesState: FlowVisualState = isTitlesActive ? 'generating' : titles.status;
    const descState: FlowVisualState = description.status;
    const tagsState: FlowVisualState = hashtags.status;

    const tagCount = parseHashtags(hashtags.value).length;
    const wordCount = getWordCount(description.value);

    return [
      {
        id: 'cover',
        label: 'Visual',
        state: coverState,
        statusText: getCoverStatusText(workspace, coverState),
        error: cover.error,
        isQuotaError: isQuotaMessage(cover.error),
        isPlaceholder: cover.variations.some((v) => v.isPlaceholder)
      },
      {
        id: 'titles',
        label: 'Titles',
        state: titlesState,
        statusText: titles.regeneratingItemId
          ? 'Refining title…'
          : titlesState === 'generating'
            ? 'Shaping titles…'
            : titlesState === 'error'
              ? 'Generation failed'
              : titlesState === 'idle'
                ? 'Standby'
                : `${titles.items.length} idea${titles.items.length === 1 ? '' : 's'}`,
        error: titles.error,
        isQuotaError: false,
        isPlaceholder: titles.items.some((t) => t.isPlaceholder)
      },
      {
        id: 'description',
        label: 'Description',
        state: descState,
        statusText:
          descState === 'generating'
            ? 'Writing liner note…'
            : descState === 'error'
              ? 'Generation failed'
              : descState === 'idle'
                ? 'Standby'
                : wordCount > 0
                  ? `${wordCount} words`
                  : 'Ready',
        error: description.error,
        isQuotaError: false,
        isPlaceholder: description.isPlaceholder && Boolean(description.value)
      },
      {
        id: 'hashtags',
        label: 'Hashtags',
        state: tagsState,
        statusText:
          tagsState === 'generating'
            ? 'Curating tags…'
            : tagsState === 'error'
              ? 'Generation failed'
              : tagsState === 'idle'
                ? 'Standby'
                : `${tagCount} tag${tagCount === 1 ? '' : 's'}`,
        error: hashtags.error,
        isQuotaError: false,
        isPlaceholder: hashtags.isPlaceholder && Boolean(hashtags.value)
      }
    ];
  }, [cover, description, hashtags, isTitlesActive, titles, workspace]);

  const streamMap = useMemo(() => {
    return Object.fromEntries(streams.map((s) => [s.id, s])) as Record<
      StudioModuleId,
      FlowStreamMeta
    >;
  }, [streams]);

  const isAnyGenerating = streams.some((s) => s.state === 'generating');
  const isAllSettled =
    isSettled(cover.status) &&
    isSettled(titles.status) &&
    !titles.regeneratingItemId &&
    isSettled(description.status) &&
    isSettled(hashtags.status);

  const completedCount = streams.filter((s) => s.state === 'completed').length;
  const failedStreams = streams.filter((s) => s.state === 'error');
  const failedCount = failedStreams.length;
  const isAllCompleted = completedCount === 4 && failedCount === 0 && !isAnyGenerating;

  // Deterministic initial expansion: start compact when reopening a fully completed release,
  // open when actively running, idle (first load), or showing errors.
  const [isExpanded, setIsExpanded] = useState<boolean>(() => !isAllCompleted);

  // Track previous transition state purely inside effects (never during render)
  const prevStateRef = useRef({
    projectKey,
    isAnyGenerating,
    isAllCompleted,
    failedCount
  });

  useEffect(() => {
    const prev = prevStateRef.current;
    prevStateRef.current = {
      projectKey,
      isAnyGenerating,
      isAllCompleted,
      failedCount
    };

    // Switching projects resets to natural state (collapsed if already complete, open otherwise)
    if (prev.projectKey !== projectKey) {
      setIsExpanded(!isAllCompleted);
      return;
    }

    // Auto-expand when generation or single-module regeneration starts
    if (!prev.isAnyGenerating && isAnyGenerating) {
      setIsExpanded(true);
      return;
    }

    // Auto-expand if a new failure requires user attention
    if (failedCount > prev.failedCount) {
      setIsExpanded(true);
      return;
    }

    // Auto-collapse cleanly once all 4 streams succeed
    if (!prev.isAllCompleted && isAllCompleted) {
      setIsExpanded(false);
    }
  }, [projectKey, isAnyGenerating, isAllCompleted, failedCount]);

  const summaryLabel = isAnyGenerating
    ? 'Composing release…'
    : failedCount > 0
      ? `${completedCount} of 4 ready · ${failedCount} failed`
      : isAllCompleted
        ? 'Release ready · 4 of 4'
        : `${completedCount} of 4 ready`;

  const originEmblemKind = useMemo(
    () => resolveOriginEmblemKind(brief.category),
    [brief.category]
  );

  const originFormatLabel =
    brief.categoryLabel?.trim() ||
    (originEmblemKind === 'music'
      ? 'Music'
      : originEmblemKind === 'music-video'
        ? 'Music Video'
        : originEmblemKind === 'short-film'
          ? 'Short Film'
          : 'Project');

  // Shared single source of truth with ReleaseCdStage and ReleaseMetadata
  const activeArtwork = useMemo(() => getSelectedCover(workspace), [workspace]);

  const primaryTitle = useMemo(() => {
    if (titles.items.length === 0) return null;
    return (
      titles.items.find((item) => item.id === titles.selectedId) ??
      titles.items[0]
    );
  }, [titles.items, titles.selectedId]);

  const parsedTags = useMemo(() => parseHashtags(hashtags.value), [hashtags.value]);
  const previewTags = parsedTags.slice(0, 3);
  const extraTagCount = Math.max(0, parsedTags.length - previewTags.length);
  const wordCount = useMemo(() => getWordCount(description.value), [description.value]);

  const stageRef = useRef<HTMLDivElement>(null);
  const originAnchorRef = useRef<HTMLSpanElement>(null);
  const anchorRefs = useRef<Record<StudioModuleId, HTMLSpanElement | null>>({
    cover: null,
    titles: null,
    description: null,
    hashtags: null
  });
  const [geometry, setGeometry] = useState<NetworkGeometry | null>(null);

  const measureNetwork = useCallback(() => {
    const stage = stageRef.current;
    const originAnchor = originAnchorRef.current;
    if (!stage || !originAnchor) return;

    const stageRect = stage.getBoundingClientRect();
    if (stageRect.width === 0 || stageRect.height === 0) return;

    const originRect = originAnchor.getBoundingClientRect();
    const ox = originRect.left - stageRect.left + originRect.width / 2;
    const oy = originRect.top - stageRect.top + originRect.height / 2;

    const targets = {} as Record<
      StudioModuleId,
      { x: number; y: number; path: string }
    >;

    const coverEl = anchorRefs.current.cover?.parentElement;
    const titlesEl = anchorRefs.current.titles?.parentElement;
    const descEl = anchorRefs.current.description?.parentElement;
    const hashEl = anchorRefs.current.hashtags?.parentElement;

    const topChannelY =
      coverEl && titlesEl
        ? Math.max(
            2,
            Math.min(
              coverEl.getBoundingClientRect().top - stageRect.top,
              titlesEl.getBoundingClientRect().top - stageRect.top
            ) - 10
          )
        : undefined;

    const midChannelY =
      coverEl && descEl
        ? (() => {
            const row1Bottom = Math.max(
              coverEl.getBoundingClientRect().bottom - stageRect.top,
              (titlesEl?.getBoundingClientRect().bottom ?? 0) - stageRect.top
            );
            const row2Top = Math.min(
              descEl.getBoundingClientRect().top - stageRect.top,
              hashEl ? hashEl.getBoundingClientRect().top - stageRect.top : Infinity
            );
            return (row1Bottom + row2Top) / 2;
          })()
        : undefined;

    for (const id of STREAM_ORDER) {
      const el = anchorRefs.current[id];
      if (!el) return;
      const r = el.getBoundingClientRect();
      const tx = r.left - stageRect.left + r.width / 2;
      const ty = r.top - stageRect.top + r.height / 2;
      const gutterY =
        id === 'titles'
          ? topChannelY
          : id === 'hashtags'
            ? midChannelY
            : undefined;
      targets[id] = {
        x: tx,
        y: ty,
        path: buildOrganicPath(ox, oy, tx, ty, id, gutterY)
      };
    }

    setGeometry((prev) => {
      if (
        prev &&
        Math.abs(prev.width - stageRect.width) < 0.5 &&
        Math.abs(prev.height - stageRect.height) < 0.5 &&
        Math.abs(prev.origin.x - ox) < 0.5 &&
        Math.abs(prev.origin.y - oy) < 0.5 &&
        STREAM_ORDER.every(
          (id) => prev.targets[id]?.path === targets[id]?.path
        )
      ) {
        return prev;
      }
      return {
        width: stageRect.width,
        height: stageRect.height,
        origin: { x: ox, y: oy },
        targets
      };
    });
  }, []);

  useEffect(() => {
    if (!isExpanded) return;

    const stage = stageRef.current;
    if (!stage) return;

    let rafId = 0;
    const scheduleMeasure = () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        measureNetwork();
      });
    };

    // Defer initial measurement out of the expand click's layout commit
    scheduleMeasure();

    // Observe only the outer stage container so child anchor updates never feed back
    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(scheduleMeasure)
        : null;
    observer?.observe(stage);

    window.addEventListener('resize', scheduleMeasure);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener('resize', scheduleMeasure);
    };
  }, [
    isExpanded,
    measureNetwork,
    activeArtwork?.imageUrl,
    primaryTitle?.text,
    wordCount,
    parsedTags.length,
    cover.status,
    titles.status,
    description.status,
    hashtags.status
  ]);

  const toggleExpanded = () => {
    setIsExpanded((prev) => !prev);
  };

  const renderStreamAction = (stream: FlowStreamMeta) => (
    <div className="lcp-stream__actions">
      {stream.id === 'cover' && stream.state === 'error' && (
        <button
          type="button"
          className="lcp-btn is-primary"
          onClick={onJumpToCoverControls}
        >
          {formatCopy.supportsFrameExtract ? 'Upload / Frame' : 'Upload Cover'}
        </button>
      )}
      <button
        type="button"
        className="lcp-btn"
        disabled={stream.state === 'generating'}
        onClick={() => onRetryModule(stream.id)}
      >
        {stream.state === 'error'
          ? 'Retry'
          : stream.state === 'generating'
            ? 'Running…'
            : 'Regen'}
      </button>
    </div>
  );

  const renderStreamError = (stream: FlowStreamMeta) => {
    if (stream.state !== 'error') return null;
    return (
      <p className="lcp-stream__error" role="alert">
        {stream.id === 'cover' && stream.isQuotaError
          ? `Daily cover quota reached. Upload a custom cover${
              formatCopy.supportsFrameExtract ? ' or extract a video frame' : ''
            } to dress the album sleeve.`
          : stream.error ?? "Couldn't complete this stream just now. Try again."}
      </p>
    );
  };

  return (
    <section
      className={`lcp${isExpanded ? ' is-expanded' : ' is-collapsed'}${
        isAnyGenerating ? ' is-active' : ''
      }${isAllCompleted ? ' is-composed' : ''}${
        failedCount > 0 ? ' has-errors' : ''
      }${isAllSettled ? ' is-settled' : ''}`}
      aria-label="Living creative pipeline"
    >
      {/* Compact Studio Transport Ribbon */}
      <div className="lcp-bar">
        <button
          type="button"
          className="lcp-toggle"
          aria-expanded={isExpanded}
          aria-controls={panelId}
          onClick={toggleExpanded}
        >
          <span className="lcp-bar__identity">
            <span className="lcp-bar__mark" aria-hidden="true" />
            <span className="lcp-bar__label">Pipeline</span>
          </span>

          <span className="lcp-bar__track" aria-hidden="true">
            {streams.map((stream) => (
              <span
                key={stream.id}
                className={`lcp-bar__segment is-${stream.state}`}
                title={`${stream.label}: ${stream.statusText}`}
              />
            ))}
          </span>

          <span className="lcp-bar__summary" aria-live="polite" aria-atomic="true">
            {summaryLabel}
          </span>

          <span className="lcp-bar__toggle-text">
            {isExpanded ? 'Hide' : 'Show'}
          </span>
        </button>
      </div>

      {/* Collapsed failure summary so issues remain visible and actionable */}
      {!isExpanded && failedStreams.length > 0 && (
        <div className="lcp-collapsed-errors" role="alert">
          {failedStreams.map((stream) => (
            <div key={stream.id} className="lcp-collapsed-err-row">
              <span className="lcp-collapsed-err-text">
                <strong>{stream.label}:</strong>{' '}
                {stream.id === 'cover' && stream.isQuotaError
                  ? `Daily cover quota reached. Upload a cover${
                      formatCopy.supportsFrameExtract ? ' or pick a frame' : ''
                    }.`
                  : stream.error ?? stream.statusText}
              </span>
              {renderStreamAction(stream)}
            </div>
          ))}
        </div>
      )}

      {/* Expanded Compact Living Creative Pipeline */}
      {isExpanded && (
        <div id={panelId} className="lcp-panel">
          <div ref={stageRef} className="lcp-canvas">
            {/* Measured organic SVG signal network (desktop & tablet) */}
            {geometry && (
              <svg
                className="lcp-network"
                viewBox={`0 0 ${geometry.width} ${geometry.height}`}
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id={gradCoverId} x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="rgba(244, 239, 230, 0.25)" />
                    <stop offset="50%" stopColor="rgba(244, 239, 230, 0.92)" />
                    <stop offset="100%" stopColor="rgba(200, 184, 154, 0.65)" />
                  </linearGradient>
                  <filter id={softGlowId} x="-30%" y="-30%" width="160%" height="160%">
                    <feGaussianBlur stdDeviation="2.2" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                {STREAM_ORDER.map((id) => {
                  const stream = streamMap[id];
                  const target = geometry.targets[id];
                  if (!target) return null;

                  const isGenerating = stream.state === 'generating';
                  const animateParticles = isGenerating && !prefersReducedMotion;

                  return (
                    <g key={id} className={`lcp-conduit lcp-conduit--${id} is-${stream.state}`}>
                      <path
                        d={target.path}
                        className={`lcp-path lcp-path--${id} is-${stream.state}`}
                      />

                      {isGenerating && id === 'cover' && (
                        <>
                          <path
                            d={target.path}
                            className="lcp-sweep lcp-sweep--cover"
                            stroke={`url(#${gradCoverId})`}
                          />
                          {animateParticles && (
                            <circle r="3" className="lcp-particle is-visual" filter={`url(#${softGlowId})`}>
                              <animateMotion
                                dur="2.2s"
                                repeatCount="indefinite"
                                path={target.path}
                                keyTimes="0;1"
                                keySplines="0.42 0 0.2 1"
                                calcMode="spline"
                              />
                            </circle>
                          )}
                        </>
                      )}

                      {isGenerating && id === 'titles' && animateParticles && (
                        <>
                          {[0, 0.55, 1.1].map((begin) => (
                            <circle key={begin} r="2.2" className="lcp-particle is-titles">
                              <animateMotion
                                dur="1.8s"
                                begin={`${begin}s`}
                                repeatCount="indefinite"
                                path={target.path}
                              />
                            </circle>
                          ))}
                        </>
                      )}

                      {isGenerating && id === 'description' && (
                        <path
                          d={target.path}
                          className="lcp-sweep lcp-sweep--description"
                        />
                      )}

                      {isGenerating && id === 'hashtags' && animateParticles && (
                        <>
                          {[0, 0.38, 0.76, 1.14].map((begin, idx) => (
                            <circle
                              key={begin}
                              r={idx % 2 === 0 ? '1.9' : '1.4'}
                              className="lcp-particle is-hashtags"
                            >
                              <animateMotion
                                dur="1.45s"
                                begin={`${begin}s`}
                                repeatCount="indefinite"
                                path={target.path}
                              />
                            </circle>
                          ))}
                        </>
                      )}

                      {isGenerating && (
                        <circle cx={target.x} cy={target.y} r="6.5" className="lcp-node-halo" />
                      )}

                      <circle
                        cx={target.x}
                        cy={target.y}
                        r="2.8"
                        className={`lcp-node-cap is-${stream.state}`}
                      />
                    </g>
                  );
                })}

                <circle
                  cx={geometry.origin.x}
                  cy={geometry.origin.y}
                  r="3.8"
                  className={`lcp-origin-cap${isAnyGenerating ? ' is-active' : ''}${
                    isAllCompleted ? ' is-composed' : ''
                  }`}
                />
              </svg>
            )}

            {/* 1. Editorial Origin — format-aware emblem + compact identity */}
            <div className="lcp-origin-col">
              <button
                type="button"
                className="lcp-origin"
                onClick={onOpenBriefDrawer}
                aria-label={`Inspect brief and media for ${brief.projectName} (${originFormatLabel})`}
              >
                <span
                  className="lcp-origin__emblem"
                  data-emblem-kind={originEmblemKind}
                  aria-hidden="true"
                >
                  <svg viewBox="0 0 88 88" className="lcp-origin__ring-svg">
                    <circle cx="44" cy="44" r="41" className="lcp-ring lcp-ring--outer" />
                    <circle cx="44" cy="44" r="31" className="lcp-ring lcp-ring--mid" />
                    <OriginEmblemArtwork kind={originEmblemKind} />
                  </svg>
                </span>

                <span className="lcp-origin__copy">
                  <span className="lcp-origin__name">{brief.projectName}</span>
                  <span className="lcp-origin__meta">
                    <span>{brief.genre}</span>
                    <span className="lcp-origin__sep" aria-hidden="true">·</span>
                    <span>{brief.mood}</span>
                  </span>
                  <span className="lcp-origin__cue">Brief &amp; media</span>
                </span>
              </button>
              <span ref={originAnchorRef} className="lcp-origin__anchor" aria-hidden="true" />
            </div>

            {/* 2. Compact Asymmetric 2×2 Creative Streams (status + minimal result cue) */}
            <div className="lcp-streams" role="list" aria-label="Creative output streams">
              {/* VISUAL */}
              <article
                role="listitem"
                className={`lcp-stream lcp-stream--cover is-${streamMap.cover.state}`}
              >
                <svg
                  className={`lcp-mobile-conduit lcp-mobile-conduit--cover is-${streamMap.cover.state}`}
                  viewBox="0 0 24 80"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path d="M 6 0 C 6 14, 18 14, 18 28 C 18 46, 6 54, 6 80" className={`lcp-mpath is-${streamMap.cover.state}`} />
                  {streamMap.cover.state === 'generating' && (
                    <path d="M 6 0 C 6 14, 18 14, 18 28 C 18 46, 6 54, 6 80" className="lcp-msweep lcp-msweep--cover" />
                  )}
                </svg>
                <span
                  ref={(el) => {
                    anchorRefs.current.cover = el;
                  }}
                  className="lcp-stream__anchor"
                  aria-hidden="true"
                />

                <div className="lcp-stream__head">
                  <div className="lcp-stream__title-group">
                    <span className={`lcp-state-mark is-${streamMap.cover.state}`} aria-hidden="true" />
                    <h3 className="lcp-stream__name">Visual</h3>
                  </div>
                  {renderStreamAction(streamMap.cover)}
                </div>

                <div className="lcp-visual-body">
                  <div
                    className={`lcp-art-frame lcp-art-frame--${formatCopy.aspect.replace(':', 'x')}${
                      streamMap.cover.state === 'generating' ? ' is-exposing' : ''
                    }${activeArtwork?.imageUrl ? ' has-art' : ''}`}
                  >
                    {activeArtwork?.imageUrl ? (
                      <img
                        src={activeArtwork.imageUrl}
                        alt={`Current ${formatCopy.heading.toLowerCase()} preview for ${brief.projectName}`}
                        width={64}
                        height={64}
                        className="lcp-art-img"
                      />
                    ) : streamMap.cover.state === 'generating' ? (
                      <div className="lcp-art-aperture" aria-hidden="true">
                        <span className="lcp-art-aperture__line" />
                      </div>
                    ) : (
                      <div className="lcp-art-empty" aria-hidden="true">
                        <span className="lcp-art-empty__ratio">{formatCopy.aspect}</span>
                      </div>
                    )}
                  </div>

                  <div className="lcp-visual-meta">
                    <span className="lcp-stream__value">{streamMap.cover.statusText}</span>
                    <span className="lcp-stream__sub">
                      {activeArtwork?.imageUrl
                        ? `${formatCopy.aspect} on sleeve`
                        : streamMap.cover.state === 'generating'
                          ? 'Rendering cover plate…'
                          : streamMap.cover.state === 'error'
                            ? 'Add cover below'
                            : `${formatCopy.aspect} awaiting cover`}
                    </span>
                  </div>
                </div>

                {renderStreamError(streamMap.cover)}
              </article>

              {/* TITLES */}
              <article
                role="listitem"
                className={`lcp-stream lcp-stream--titles is-${streamMap.titles.state}`}
              >
                <svg
                  className={`lcp-mobile-conduit lcp-mobile-conduit--titles is-${streamMap.titles.state}`}
                  viewBox="0 0 24 80"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path d="M 6 0 C 6 16, 16 14, 16 28 C 16 44, 6 56, 6 80" className={`lcp-mpath is-${streamMap.titles.state}`} />
                  {streamMap.titles.state === 'generating' && (
                    <path d="M 6 0 C 6 16, 16 14, 16 28 C 16 44, 6 56, 6 80" className="lcp-msweep lcp-msweep--titles" />
                  )}
                </svg>
                <span
                  ref={(el) => {
                    anchorRefs.current.titles = el;
                  }}
                  className="lcp-stream__anchor"
                  aria-hidden="true"
                />

                <div className="lcp-stream__head">
                  <div className="lcp-stream__title-group">
                    <span className={`lcp-state-mark is-${streamMap.titles.state}`} aria-hidden="true" />
                    <h3 className="lcp-stream__name">Titles</h3>
                  </div>
                  {renderStreamAction(streamMap.titles)}
                </div>

                <div className="lcp-stream__body">
                  {primaryTitle ? (
                    <>
                      <p className="lcp-titles-lead">{primaryTitle.text}</p>
                      <span className="lcp-stream__sub">
                        {streamMap.titles.statusText}
                        {streamMap.titles.isPlaceholder && streamMap.titles.state === 'completed'
                          ? ' · Placeholder'
                          : ''}
                      </span>
                    </>
                  ) : streamMap.titles.state === 'generating' ? (
                    <p className="lcp-muted-note is-active">Shaping release title ideas…</p>
                  ) : streamMap.titles.state === 'idle' ? (
                    <p className="lcp-muted-note">Waiting to begin.</p>
                  ) : null}
                </div>

                {renderStreamError(streamMap.titles)}
              </article>

              {/* DESCRIPTION */}
              <article
                role="listitem"
                className={`lcp-stream lcp-stream--description is-${streamMap.description.state}`}
              >
                <svg
                  className={`lcp-mobile-conduit lcp-mobile-conduit--description is-${streamMap.description.state}`}
                  viewBox="0 0 24 80"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path d="M 6 0 C 6 18, 17 18, 17 30 C 17 48, 6 58, 6 80" className={`lcp-mpath is-${streamMap.description.state}`} />
                  {streamMap.description.state === 'generating' && (
                    <path d="M 6 0 C 6 18, 17 18, 17 30 C 17 48, 6 58, 6 80" className="lcp-msweep lcp-msweep--description" />
                  )}
                </svg>
                <span
                  ref={(el) => {
                    anchorRefs.current.description = el;
                  }}
                  className="lcp-stream__anchor"
                  aria-hidden="true"
                />

                <div className="lcp-stream__head">
                  <div className="lcp-stream__title-group">
                    <span
                      className={`lcp-state-mark is-${streamMap.description.state}`}
                      aria-hidden="true"
                    />
                    <h3 className="lcp-stream__name">Description</h3>
                  </div>
                  {renderStreamAction(streamMap.description)}
                </div>

                <div className="lcp-stream__body">
                  {streamMap.description.state === 'completed' ? (
                    <>
                      <span className="lcp-stream__value">
                        {wordCount > 0 ? `${wordCount} words drafted` : 'Draft ready'}
                      </span>
                      <span className="lcp-stream__sub">
                        {streamMap.description.isPlaceholder
                          ? 'Placeholder · edit in metadata below'
                          : 'Editable in metadata below'}
                      </span>
                    </>
                  ) : streamMap.description.state === 'generating' ? (
                    <p className="lcp-muted-note is-active">Writing release notes…</p>
                  ) : streamMap.description.state === 'idle' ? (
                    <p className="lcp-muted-note">Waiting to begin.</p>
                  ) : null}
                </div>

                {renderStreamError(streamMap.description)}
              </article>

              {/* HASHTAGS */}
              <article
                role="listitem"
                className={`lcp-stream lcp-stream--hashtags is-${streamMap.hashtags.state}`}
              >
                <svg
                  className={`lcp-mobile-conduit lcp-mobile-conduit--hashtags is-${streamMap.hashtags.state}`}
                  viewBox="0 0 24 80"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path d="M 6 0 C 6 16, 16 14, 16 28" className={`lcp-mpath is-${streamMap.hashtags.state}`} />
                  {streamMap.hashtags.state === 'generating' && (
                    <path d="M 6 0 C 6 16, 16 14, 16 28" className="lcp-msweep lcp-msweep--hashtags" />
                  )}
                </svg>
                <span
                  ref={(el) => {
                    anchorRefs.current.hashtags = el;
                  }}
                  className="lcp-stream__anchor"
                  aria-hidden="true"
                />

                <div className="lcp-stream__head">
                  <div className="lcp-stream__title-group">
                    <span className={`lcp-state-mark is-${streamMap.hashtags.state}`} aria-hidden="true" />
                    <h3 className="lcp-stream__name">Hashtags</h3>
                  </div>
                  {renderStreamAction(streamMap.hashtags)}
                </div>

                <div className="lcp-stream__body">
                  {parsedTags.length > 0 ? (
                    <>
                      <span className="lcp-stream__value">{streamMap.hashtags.statusText}</span>
                      <span className="lcp-tags-inline">
                        {previewTags.join('  ')}
                        {extraTagCount > 0 ? `  +${extraTagCount}` : ''}
                      </span>
                    </>
                  ) : streamMap.hashtags.state === 'generating' ? (
                    <p className="lcp-muted-note is-active">Curating discovery tags…</p>
                  ) : streamMap.hashtags.state === 'idle' ? (
                    <p className="lcp-muted-note">Waiting to begin.</p>
                  ) : null}
                </div>

                {renderStreamError(streamMap.hashtags)}
              </article>
            </div>
          </div>

          {/* Subtle transition stem into the physical CD centerpiece below */}
          <div className={`lcp-handoff${isAllCompleted ? ' is-composed' : ''}`} aria-hidden="true">
            <span className="lcp-handoff__stem" />
          </div>
        </div>
      )}
    </section>
  );
}

export default GenerationFlowCanvas;
