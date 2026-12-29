import { useRef, useState } from 'react';
import { formatDuration } from '../../services/mediaUploadService';
import { validateCoverImageFile } from '../../services/studioGenerationService';
import type {
  GenerationStatus,
  StudioModuleId,
  StudioProjectContext,
  StudioWorkspaceState
} from '../../types/studio';
import { COVER_FORMAT_COPY } from '../../types/studio';
import ArtworkSpotlightCard from './ArtworkSpotlightCard';
import StudioPreviewPanel from './StudioPreviewPanel';
import './StudioWorkflowCanvas.css';

export interface StudioWorkflowCanvasProps {
  project: StudioProjectContext;
  workspace: StudioWorkspaceState;
  isPlaceholderMode: boolean;
  onSelectModule: (moduleId: StudioModuleId) => void;
  onGenerateCover: () => void;
  onSelectCover: (coverId: string) => void;
  onUploadCustomCover: (file: File) => void;
  onRemoveCustomCover: () => void;
  onCaptureVideoFrame: (timeSeconds: number) => Promise<void>;
  onRemoveVideoFrame: (frameId: string) => void;
  onGenerateTitles: () => void;
  onRegenerateTitleItem: (titleId: string, index: number) => void;
  onSelectTitle: (titleId: string) => void;
  onUpdateTitleText: (titleId: string, text: string) => void;
  onGenerateDescription: () => void;
  onUpdateDescription: (value: string) => void;
  onGenerateHashtags: () => void;
  onUpdateHashtags: (value: string) => void;
  onCopyText: (label: string, text: string) => void;
}

function StatusLabel({
  status,
  isPlaceholder
}: {
  status: GenerationStatus;
  isPlaceholder?: boolean;
}) {
  const text =
    status === 'idle'
      ? 'Queued'
      : status === 'generating'
        ? 'Generating…'
        : status === 'error'
          ? 'Error'
          : isPlaceholder
            ? 'Placeholder'
            : 'Ready';

  return (
    <span className={`pl-status pl-status--${status}`}>
      <span className="pl-status__dot" aria-hidden="true" />
      {text}
    </span>
  );
}

export function StudioWorkflowCanvas({
  project,
  workspace,
  isPlaceholderMode,
  onSelectModule,
  onGenerateCover,
  onSelectCover,
  onUploadCustomCover,
  onRemoveCustomCover,
  onCaptureVideoFrame,
  onRemoveVideoFrame,
  onGenerateTitles,
  onRegenerateTitleItem,
  onSelectTitle,
  onUpdateTitleText,
  onGenerateDescription,
  onUpdateDescription,
  onGenerateHashtags,
  onUpdateHashtags,
  onCopyText
}: StudioWorkflowCanvasProps) {
  const { brief, mediaAsset } = project;
  const { selectedModule, cover, titles, description, hashtags } = workspace;
  const formatCopy = COVER_FORMAT_COPY[brief.category];

  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewVideoRef = useRef<HTMLVideoElement>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [editingTitleId, setEditingTitleId] = useState<string | null>(null);
  const [showFramePicker, setShowFramePicker] = useState(false);
  const [frameTime, setFrameTime] = useState<number>(0);
  const [detectedDuration, setDetectedDuration] = useState<number | null>(null);
  const [isVideoReady, setIsVideoReady] = useState(false);
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const [isVideoMuted, setIsVideoMuted] = useState(true);
  const [videoLoadError, setVideoLoadError] = useState<string | null>(null);
  const [isCapturingFrame, setIsCapturingFrame] = useState(false);
  const [frameError, setFrameError] = useState<string | null>(null);

  const videoUrl =
    mediaAsset?.kind === 'video' ? mediaAsset.objectUrl ?? null : null;

  const videoDuration =
    detectedDuration && detectedDuration > 0
      ? detectedDuration
      : mediaAsset?.kind === 'video' && mediaAsset.durationSeconds
        ? Math.max(0.1, mediaAsset.durationSeconds)
        : 0;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const check = validateCoverImageFile(file);
    if (!check.valid) {
      setUploadError(check.error ?? 'Invalid image file.');
      return;
    }
    setUploadError(null);
    onUploadCustomCover(file);
  };

  const handleToggleVideoPlay = async () => {
    const video = previewVideoRef.current;
    if (!video || !isVideoReady || videoLoadError) return;
    if (video.paused) {
      try {
        await video.play();
      } catch {
        setVideoLoadError('Playback could not start for this video file.');
      }
    } else {
      video.pause();
    }
  };

  const handleSeekPreview = (nextTime: number) => {
    const clamped = videoDuration > 0 ? Math.max(0, Math.min(nextTime, videoDuration)) : 0;
    setFrameTime(clamped);
    const video = previewVideoRef.current;
    if (video && Number.isFinite(clamped)) {
      try {
        video.currentTime = clamped;
      } catch {
        // Ignore seek errors before media metadata settles
      }
    }
  };

  const handleCaptureFrame = async () => {
    if (!videoUrl || mediaAsset?.kind !== 'video') return;
    const video = previewVideoRef.current;
    if (video && !video.paused) {
      video.pause();
    }
    const targetTime =
      video && Number.isFinite(video.currentTime) ? video.currentTime : frameTime;
    setFrameTime(targetTime);
    setFrameError(null);
    setIsCapturingFrame(true);
    try {
      await onCaptureVideoFrame(targetTime);
    } catch (err) {
      setFrameError(
        err instanceof Error ? err.message : 'Unable to capture frame from video.'
      );
    } finally {
      setIsCapturingFrame(false);
    }
  };

  const coverHasSelection = Boolean(cover.selectedId);
  const contentBusy =
    titles.status === 'generating' ||
    description.status === 'generating' ||
    hashtags.status === 'generating';

  return (
    <div className="pl-scroller" aria-label="Horizontal creative production pipeline">
      {isPlaceholderMode && (
        <div className="pl-dev-note" role="note">
          <span className="pl-dev-note__tag">Placeholder Mode</span>
          <span>
            AI backend not yet connected — stages run automatically with clearly labeled
            development placeholders.
          </span>
        </div>
      )}

      <div className="pl-track">
        {/* Source anchor connector */}
        <div className="pl-anchor" aria-hidden="true">
          <span className="pl-anchor__dot" />
          <span className="pl-anchor__line" />
        </div>

        {/* ======================================================
            STAGE 01 — COVER VISUAL GENERATION
            ====================================================== */}
        <section
          className={`pl-stage pl-stage--cover is-${brief.category}${
            selectedModule === 'cover' ? ' is-focused' : ''
          }`}
          onClick={() => onSelectModule('cover')}
          aria-label="Cover visual generation"
        >
          <header className="pl-stage__head">
            <div>
              <span className="pl-stage__kicker">01 · Visual</span>
              <h2 className="pl-stage__title">{formatCopy.heading}</h2>
            </div>

            <div className="pl-stage__head-right">
              <StatusLabel
                status={cover.status}
                isPlaceholder={cover.variations.some((v) => v.isPlaceholder)}
              />
              <button
                type="button"
                className="pl-text-btn"
                disabled={cover.status === 'generating'}
                onClick={(e) => {
                  e.stopPropagation();
                  onGenerateCover();
                }}
              >
                {cover.status === 'generating' ? 'Working…' : 'Regenerate'}
              </button>
            </div>
          </header>

          <p className="pl-stage__hint">
            {coverHasSelection
              ? 'Selection flows directly into the promotional preview.'
              : 'Choose one of the 3 variations below to set your cover.'}
          </p>

          {cover.status === 'error' && (
            <div className="pl-error" role="alert">
              <span>{cover.error ?? 'Could not prepare cover variations.'}</span>
              <button
                type="button"
                className="pl-text-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onGenerateCover();
                }}
              >
                Retry
              </button>
            </div>
          )}

          {/* Three interactive Tilted + Spotlight artwork tiles */}
          <div
            className={`pl-artwork-row is-${brief.category}`}
            onClick={(e) => e.stopPropagation()}
          >
            {cover.status === 'generating' && cover.variations.length === 0
              ? [1, 2, 3].map((slot) => (
                  <div
                    key={slot}
                    className={`pl-artwork-skeleton is-${formatCopy.aspect.replace(':', '-')}`}
                    aria-hidden="true"
                  >
                    <span>Preparing 0{slot}…</span>
                  </div>
                ))
              : cover.variations.map((item, idx) => (
                  <ArtworkSpotlightCard
                    key={item.id}
                    item={item}
                    index={idx}
                    selected={cover.selectedId === item.id}
                    onSelect={(id) => {
                      onSelectModule('cover');
                      onSelectCover(id);
                    }}
                  />
                ))}
          </div>

          {/* Separate, clear alternative actions */}
          <div
            className="pl-cover-alternatives"
            onClick={(e) => e.stopPropagation()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              hidden
              onChange={handleFileChange}
            />

            <div className="pl-alt-actions">
              <button
                type="button"
                className="pl-alt-btn"
                onClick={() => fileInputRef.current?.click()}
              >
                {cover.customUpload ? 'Replace uploaded cover' : 'Upload your own cover'}
              </button>

              {formatCopy.supportsFrameExtract && (
                <button
                  type="button"
                  className={`pl-alt-btn${showFramePicker ? ' is-open' : ''}`}
                  onClick={() => setShowFramePicker((prev) => !prev)}
                >
                  Choose a frame from your video
                </button>
              )}

              {cover.customUpload && (
                <button
                  type="button"
                  className="pl-text-btn"
                  onClick={onRemoveCustomCover}
                >
                  Remove upload
                </button>
              )}
            </div>

            {uploadError && <p className="pl-inline-error">{uploadError}</p>}

            {/* Uploaded custom cover selector strip */}
            {cover.customUpload && (
              <button
                type="button"
                className={`pl-alt-strip${
                  cover.selectedId === cover.customUpload.id ? ' is-selected' : ''
                }`}
                aria-pressed={cover.selectedId === cover.customUpload.id}
                onClick={() => {
                  onSelectModule('cover');
                  onSelectCover(cover.customUpload!.id);
                }}
              >
                {cover.customUpload.imageUrl && (
                  <img
                    src={cover.customUpload.imageUrl}
                    alt={cover.customUpload.label}
                  />
                )}
                <span>
                  <strong>{cover.customUpload.fileName ?? cover.customUpload.label}</strong>
                  <small>
                    {cover.selectedId === cover.customUpload.id
                      ? 'Selected custom upload'
                      : 'Use custom upload'}
                  </small>
                </span>
              </button>
            )}

            {/* Video frame picker drawer */}
            {formatCopy.supportsFrameExtract && showFramePicker && (
              <div className="pl-frame-drawer" aria-label="Video frame selector">
                {mediaAsset?.kind === 'video' && videoUrl ? (
                  <>
                    <div className="pl-frame-preview">
                      <video
                        key={videoUrl}
                        ref={previewVideoRef}
                        src={videoUrl}
                        muted={isVideoMuted}
                        playsInline
                        preload="metadata"
                        className="pl-frame-video"
                        onClick={() => void handleToggleVideoPlay()}
                        onLoadStart={() => {
                          setIsVideoReady(false);
                          setIsVideoPlaying(false);
                          setDetectedDuration(null);
                          setVideoLoadError(null);
                          setFrameError(null);
                        }}
                        onLoadedMetadata={(e) => {
                          const d = e.currentTarget.duration;
                          if (Number.isFinite(d) && d > 0) {
                            setDetectedDuration(d);
                          }
                          setVideoLoadError(null);
                          setIsVideoReady(true);
                          if (frameTime > 0 && Number.isFinite(frameTime)) {
                            const maxT = Number.isFinite(d) && d > 0 ? d : frameTime;
                            e.currentTarget.currentTime = Math.min(frameTime, maxT);
                          }
                        }}
                        onLoadedData={() => {
                          setVideoLoadError(null);
                          setIsVideoReady(true);
                        }}
                        onCanPlay={() => {
                          setIsVideoReady(true);
                        }}
                        onTimeUpdate={(e) => {
                          setFrameTime(e.currentTarget.currentTime);
                        }}
                        onPlay={() => setIsVideoPlaying(true)}
                        onPause={() => setIsVideoPlaying(false)}
                        onEnded={() => setIsVideoPlaying(false)}
                        onError={() => {
                          setIsVideoReady(false);
                          setIsVideoPlaying(false);
                          setVideoLoadError(
                            'Unable to preview this video format in your browser. Try MP4 (H.264) or WebM.'
                          );
                        }}
                      />

                      {!isVideoReady && !videoLoadError && (
                        <div className="pl-frame-overlay" role="status" aria-live="polite">
                          Loading video preview…
                        </div>
                      )}

                      {videoLoadError && (
                        <div className="pl-frame-overlay is-error" role="alert">
                          {videoLoadError}
                        </div>
                      )}
                    </div>

                    <div className="pl-frame-drawer__row">
                      <button
                        type="button"
                        className="pl-frame-icon-btn"
                        disabled={!isVideoReady || Boolean(videoLoadError)}
                        aria-label={isVideoPlaying ? 'Pause video' : 'Play video'}
                        title={isVideoPlaying ? 'Pause' : 'Play'}
                        onClick={() => void handleToggleVideoPlay()}
                      >
                        {isVideoPlaying ? (
                          <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
                            <rect x="2" y="1.5" width="3" height="9" rx="0.7" />
                            <rect x="7" y="1.5" width="3" height="9" rx="0.7" />
                          </svg>
                        ) : (
                          <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
                            <path d="M2.5 1.8a.5.5 0 0 1 .76-.43l6.8 4.2a.5.5 0 0 1 0 .86l-6.8 4.2a.5.5 0 0 1-.76-.43V1.8Z" />
                          </svg>
                        )}
                      </button>

                      <button
                        type="button"
                        className="pl-frame-icon-btn"
                        disabled={!isVideoReady || Boolean(videoLoadError)}
                        aria-label={isVideoMuted ? 'Unmute video' : 'Mute video'}
                        title={isVideoMuted ? 'Unmute' : 'Mute'}
                        onClick={() => setIsVideoMuted((prev) => !prev)}
                      >
                        {isVideoMuted ? (
                          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M8 3.2 4.6 6H2v4h2.6L8 12.8V3.2Z" />
                            <path d="m11 6 3.5 4m0-4L11 10" />
                          </svg>
                        ) : (
                          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M8 3.2 4.6 6H2v4h2.6L8 12.8V3.2Z" />
                            <path d="M10.8 5.6a3.4 3.4 0 0 1 0 4.8" />
                            <path d="M12.7 3.8a6 6 0 0 1 0 8.4" />
                          </svg>
                        )}
                      </button>

                      <input
                        type="range"
                        min={0}
                        max={videoDuration > 0 ? videoDuration : 0}
                        step={0.1}
                        disabled={!isVideoReady || Boolean(videoLoadError) || videoDuration <= 0}
                        value={
                          videoDuration > 0 ? Math.min(frameTime, videoDuration) : 0
                        }
                        onChange={(e) => handleSeekPreview(Number(e.target.value))}
                        aria-label="Seek video timeline"
                        className="pl-frame-slider"
                      />

                      <span className="pl-frame-time">
                        {formatDuration(frameTime)} / {formatDuration(videoDuration)}
                      </span>

                      <button
                        type="button"
                        className="pl-alt-btn"
                        disabled={
                          isCapturingFrame || !isVideoReady || Boolean(videoLoadError)
                        }
                        onClick={handleCaptureFrame}
                      >
                        {isCapturingFrame ? 'Capturing…' : 'Use Frame'}
                      </button>
                    </div>
                  </>
                ) : (
                  <p className="pl-frame-empty">
                    Uploaded video is unavailable in this session. Re-attach it in Idea Machine.
                  </p>
                )}

                {frameError && <p className="pl-inline-error" role="alert">{frameError}</p>}

                {cover.videoFrames.length > 0 && (
                  <div className="pl-frame-list">
                    {cover.videoFrames.map((frame) => {
                      const isActive = cover.selectedId === frame.id;
                      return (
                        <div
                          key={frame.id}
                          className={`pl-frame-chip${isActive ? ' is-selected' : ''}`}
                        >
                          <button
                            type="button"
                            className="pl-frame-chip__btn"
                            onClick={() => {
                              onSelectModule('cover');
                              onSelectCover(frame.id);
                              const video = previewVideoRef.current;
                              if (video && !video.paused) {
                                video.pause();
                              }
                              if (
                                typeof frame.frameTimeSeconds === 'number' &&
                                Number.isFinite(frame.frameTimeSeconds)
                              ) {
                                handleSeekPreview(frame.frameTimeSeconds);
                              }
                            }}
                          >
                            {frame.imageUrl && <img src={frame.imageUrl} alt={frame.label} />}
                            <span>{formatDuration(frame.frameTimeSeconds ?? 0)}</span>
                          </button>
                          <button
                            type="button"
                            className="pl-frame-chip__del"
                            aria-label="Remove captured frame"
                            onClick={() => onRemoveVideoFrame(frame.id)}
                          >
                            ×
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Purposeful Horizontal Connector: Cover → Content Suite */}
        <div
          className={`pl-bridge pl-bridge--fan-out${coverHasSelection ? ' is-active' : ''}`}
          aria-hidden="true"
        >
          <svg viewBox="0 0 72 340" preserveAspectRatio="none">
            <path d="M 0 170 C 36 170, 36 58, 72 58" />
            <path d="M 0 170 L 72 170" />
            <path d="M 0 170 C 36 170, 36 282, 72 282" />
            <circle cx="4" cy="170" r="3" />
          </svg>
        </div>

        {/* ======================================================
            STAGE 02 — CONNECTED CONTENT SUITE
            ====================================================== */}
        <section
          className="pl-stage pl-stage--content"
          aria-label="Connected content generation"
        >
          <header className="pl-stage__head pl-stage__head--content">
            <div>
              <span className="pl-stage__kicker">02 · Content</span>
              <h2 className="pl-stage__title">Copy &amp; Discovery</h2>
            </div>
            <span className="pl-stage__meta">
              {contentBusy ? 'Generating independently…' : 'Independent outputs'}
            </span>
          </header>

          {/* A. TITLE IDEAS */}
          <article
            className={`pl-module${selectedModule === 'titles' ? ' is-focused' : ''}`}
            onClick={() => onSelectModule('titles')}
          >
            <div className="pl-module__head">
              <h3>Title Ideas</h3>
              <div className="pl-module__head-right">
                <StatusLabel
                  status={titles.status}
                  isPlaceholder={titles.items.some((t) => t.isPlaceholder)}
                />
                <button
                  type="button"
                  className="pl-text-btn"
                  disabled={titles.status === 'generating'}
                  onClick={(e) => {
                    e.stopPropagation();
                    onGenerateTitles();
                  }}
                >
                  Regenerate all
                </button>
              </div>
            </div>

            {titles.status === 'error' && (
              <div className="pl-error" role="alert">
                <span>{titles.error ?? 'Title generation failed.'}</span>
                <button
                  type="button"
                  className="pl-text-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    onGenerateTitles();
                  }}
                >
                  Retry
                </button>
              </div>
            )}

            {titles.status === 'generating' && titles.items.length === 0 ? (
              <p className="pl-pending">Generating 5 title suggestions…</p>
            ) : (
              <ul className="pl-titles" onClick={(e) => e.stopPropagation()}>
                {titles.items.map((item, idx) => {
                  const isSelected = titles.selectedId === item.id;
                  const isEditing = editingTitleId === item.id;
                  const isRegen = titles.regeneratingItemId === item.id;

                  return (
                    <li
                      key={item.id}
                      className={`pl-title-row${isSelected ? ' is-selected' : ''}`}
                    >
                      <button
                        type="button"
                        className="pl-title-row__pick"
                        aria-pressed={isSelected}
                        onClick={() => {
                          onSelectModule('titles');
                          onSelectTitle(item.id);
                        }}
                      >
                        <span className="pl-title-row__dot" aria-hidden="true" />
                        {isEditing ? (
                          <input
                            type="text"
                            className="pl-title-row__input"
                            value={item.text}
                            autoFocus
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => onUpdateTitleText(item.id, e.target.value)}
                            onBlur={() => setEditingTitleId(null)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === 'Escape') {
                                setEditingTitleId(null);
                              }
                            }}
                          />
                        ) : (
                          <span className="pl-title-row__text">{item.text}</span>
                        )}
                      </button>

                      <span className="pl-title-row__actions">
                        <button
                          type="button"
                          className="pl-micro-btn"
                          onClick={() => setEditingTitleId(isEditing ? null : item.id)}
                        >
                          {isEditing ? 'Done' : 'Edit'}
                        </button>
                        <button
                          type="button"
                          className="pl-micro-btn"
                          onClick={() => onCopyText(`Title ${idx + 1}`, item.text)}
                        >
                          Copy
                        </button>
                        <button
                          type="button"
                          className="pl-micro-btn"
                          disabled={isRegen}
                          onClick={() => onRegenerateTitleItem(item.id, idx)}
                        >
                          {isRegen ? '…' : 'Regen'}
                        </button>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </article>

          {/* B. DESCRIPTION */}
          <article
            className={`pl-module${selectedModule === 'description' ? ' is-focused' : ''}`}
            onClick={() => onSelectModule('description')}
          >
            <div className="pl-module__head">
              <h3>Description</h3>
              <div className="pl-module__head-right">
                <StatusLabel
                  status={description.status}
                  isPlaceholder={description.isPlaceholder && Boolean(description.value)}
                />
                <button
                  type="button"
                  className="pl-text-btn"
                  disabled={!description.value.trim()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onCopyText('Description', description.value);
                  }}
                >
                  Copy
                </button>
                <button
                  type="button"
                  className="pl-text-btn"
                  disabled={description.status === 'generating'}
                  onClick={(e) => {
                    e.stopPropagation();
                    onGenerateDescription();
                  }}
                >
                  Regenerate
                </button>
              </div>
            </div>

            {description.status === 'error' && (
              <div className="pl-error" role="alert">
                <span>{description.error ?? 'Description generation failed.'}</span>
                <button
                  type="button"
                  className="pl-text-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    onGenerateDescription();
                  }}
                >
                  Retry
                </button>
              </div>
            )}

            {description.status === 'generating' && !description.value ? (
              <p className="pl-pending">Drafting promotional description…</p>
            ) : (
              <textarea
                className="pl-textarea"
                rows={4}
                value={description.value}
                onFocus={() => onSelectModule('description')}
                onChange={(e) => onUpdateDescription(e.target.value)}
                placeholder="Promotional description…"
                aria-label="Promotional description"
              />
            )}
          </article>

          {/* C. HASHTAGS */}
          <article
            className={`pl-module${selectedModule === 'hashtags' ? ' is-focused' : ''}`}
            onClick={() => onSelectModule('hashtags')}
          >
            <div className="pl-module__head">
              <h3>Hashtags</h3>
              <div className="pl-module__head-right">
                <StatusLabel
                  status={hashtags.status}
                  isPlaceholder={hashtags.isPlaceholder && Boolean(hashtags.value)}
                />
                <button
                  type="button"
                  className="pl-text-btn"
                  disabled={!hashtags.value.trim()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onCopyText('Hashtags', hashtags.value);
                  }}
                >
                  Copy
                </button>
                <button
                  type="button"
                  className="pl-text-btn"
                  disabled={hashtags.status === 'generating'}
                  onClick={(e) => {
                    e.stopPropagation();
                    onGenerateHashtags();
                  }}
                >
                  Regenerate
                </button>
              </div>
            </div>

            {hashtags.status === 'error' && (
              <div className="pl-error" role="alert">
                <span>{hashtags.error ?? 'Hashtag generation failed.'}</span>
                <button
                  type="button"
                  className="pl-text-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    onGenerateHashtags();
                  }}
                >
                  Retry
                </button>
              </div>
            )}

            {hashtags.status === 'generating' && !hashtags.value ? (
              <p className="pl-pending">Generating relevant hashtags…</p>
            ) : (
              <textarea
                className="pl-textarea pl-textarea--mono"
                rows={2}
                value={hashtags.value}
                onFocus={() => onSelectModule('hashtags')}
                onChange={(e) => onUpdateHashtags(e.target.value)}
                placeholder="#muselab"
                aria-label="Hashtags"
              />
            )}
          </article>
        </section>

        {/* Converging Horizontal Connector: Content Suite → Final Promotional Preview */}
        <div
          className="pl-bridge pl-bridge--fan-in is-active"
          aria-hidden="true"
        >
          <svg viewBox="0 0 72 340" preserveAspectRatio="none">
            <path d="M 0 58 C 36 58, 36 170, 72 170" />
            <path d="M 0 170 L 72 170" />
            <path d="M 0 282 C 36 282, 36 170, 72 170" />
            <circle cx="68" cy="170" r="3.5" />
          </svg>
        </div>

        {/* ======================================================
            FINAL DESTINATION — PROMOTIONAL PACKAGE PREVIEW
            ====================================================== */}
        <div className="pl-destination">
          <StudioPreviewPanel
            project={project}
            workspace={workspace}
            onSelectModule={onSelectModule}
            onCopyText={onCopyText}
          />
        </div>
      </div>
    </div>
  );
}

export default StudioWorkflowCanvas;
