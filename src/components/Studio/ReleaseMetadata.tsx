import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { formatDuration } from '../../services/mediaUploadService';
import { validateCoverImageFile } from '../../services/studioGenerationService';
import type {
  CoverVariation,
  StudioModuleId,
  StudioProjectContext,
  StudioWorkspaceState
} from '../../types/studio';
import { COVER_FORMAT_COPY, getSelectedCover } from '../../types/studio';
import ArtworkSpotlightCard from './ArtworkSpotlightCard';
import './ReleaseMetadata.css';

export interface ReleaseMetadataProps {
  project: StudioProjectContext;
  workspace: StudioWorkspaceState;
  savedProjectId: string | null;
  isSavingProject: boolean;
  isPlaceholderMode: boolean;
  onSaveProject: () => Promise<void>;
  onSelectModule: (moduleId: StudioModuleId) => void;
  onGenerateCover: (count?: 1 | 3) => void;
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

function getCoverSourceLabel(cover: CoverVariation | null): string {
  if (!cover) return 'No Cover Selected';
  if (cover.source === 'custom-upload') return 'Custom Upload';
  if (cover.source === 'video-frame') return 'Video Frame';
  if (cover.source === 'generated-ai' && !cover.isPlaceholder) return 'AI Generated';
  return 'Placeholder Variation';
}

function useAutoResizeTextarea(value: string) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;

    const resize = () => {
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    };

    resize();

    if (typeof ResizeObserver === 'undefined') return;
    let lastWidth = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth !== lastWidth) {
        lastWidth = el.clientWidth;
        resize();
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [value]);

  return ref;
}

/**
 * Editorial, music-app-inspired release metadata anchored below ReleaseCdStage.
 * Replaces the old 3-column StudioWorkflowCanvas + StudioPreviewPanel with a
 * single calm vertical sheet: Title → Title Ideas → Description → Hashtags →
 * Artwork & Video Frame Controls → Release Actions.
 */
export function ReleaseMetadata({
  project,
  workspace,
  savedProjectId,
  isSavingProject,
  isPlaceholderMode,
  onSaveProject,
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
}: ReleaseMetadataProps) {
  const { brief, mediaAsset } = project;
  const { cover, titles, description, hashtags } = workspace;
  const formatCopy = COVER_FORMAT_COPY[brief.category];

  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewVideoRef = useRef<HTMLVideoElement>(null);

  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showFramePicker, setShowFramePicker] = useState(false);
  const [frameTime, setFrameTime] = useState<number>(0);
  const [detectedDuration, setDetectedDuration] = useState<number | null>(null);
  const [isVideoReady, setIsVideoReady] = useState(false);
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const [isVideoMuted, setIsVideoMuted] = useState(true);
  const [videoLoadError, setVideoLoadError] = useState<string | null>(null);
  const [isCapturingFrame, setIsCapturingFrame] = useState(false);
  const [frameError, setFrameError] = useState<string | null>(null);

  const selectedCover = useMemo(() => getSelectedCover(workspace), [workspace]);

  const activeTitle = useMemo(() => {
    if (titles.selectedId) {
      return titles.items.find((t) => t.id === titles.selectedId) ?? titles.items[0] ?? null;
    }
    return titles.items[0] ?? null;
  }, [titles.items, titles.selectedId]);

  const activeTitleText = activeTitle?.text ?? brief.projectName;

  const titleRef = useAutoResizeTextarea(activeTitleText);
  const descRef = useAutoResizeTextarea(description.value);
  const tagsRef = useAutoResizeTextarea(hashtags.value);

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
    parts.push(activeTitleText);
    if (description.value.trim()) parts.push(description.value.trim());
    if (hashtags.value.trim()) parts.push(hashtags.value.trim());
    return parts.join('\n\n');
  }, [activeTitleText, description.value, hashtags.value]);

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

  const handleToggleVideoPlay = useCallback(async () => {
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
  }, [isVideoReady, videoLoadError]);

  const handleSeekPreview = useCallback(
    (nextTime: number) => {
      const clamped =
        videoDuration > 0 ? Math.max(0, Math.min(nextTime, videoDuration)) : 0;
      setFrameTime(clamped);
      const video = previewVideoRef.current;
      if (video && Number.isFinite(clamped)) {
        try {
          video.currentTime = clamped;
        } catch {
          // Ignore seek errors before metadata settles
        }
      }
    },
    [videoDuration]
  );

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

  const coverSourceLabel = getCoverSourceLabel(selectedCover);

  return (
    <div className="rm-sheet" aria-label="Release metadata and artwork controls">
      {isPlaceholderMode && (
        <div className="rm-placeholder-note" role="note">
          <strong>Placeholder Mode:</strong> AI backend not connected — outputs use
          labeled development placeholders.
        </div>
      )}

      {/* 1. RELEASE TITLE & TITLE IDEAS */}
      <section className="rm-section" aria-labelledby="rm-title-heading">
        <div className="rm-section__head">
          <h2 id="rm-title-heading" className="rm-section__label">
            Release Title
          </h2>
          <div className="rm-section__actions">
            <button
              type="button"
              className="rm-text-btn"
              disabled={!activeTitleText.trim()}
              onClick={() => onCopyText('Release title', activeTitleText)}
            >
              Copy
            </button>
            <button
              type="button"
              className="rm-text-btn"
              disabled={titles.status === 'generating'}
              onClick={onGenerateTitles}
            >
              {titles.status === 'generating' ? 'Generating…' : 'Regenerate all'}
            </button>
          </div>
        </div>

        {activeTitle ? (
          <textarea
            ref={titleRef}
            rows={1}
            className="rm-title-editor"
            value={activeTitle.text}
            aria-label="Edit selected release title"
            onFocus={() => onSelectModule('titles')}
            onChange={(e) => onUpdateTitleText(activeTitle.id, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                e.currentTarget.blur();
              }
            }}
          />
        ) : (
          <p className="rm-title-fallback">
            {titles.status === 'generating'
              ? 'Generating title ideas…'
              : activeTitleText}
          </p>
        )}

        {titles.status === 'error' && (
          <div className="rm-error" role="alert">
            <span>{titles.error ?? 'Title generation failed.'}</span>
            <button type="button" className="rm-text-btn" onClick={onGenerateTitles}>
              Retry
            </button>
          </div>
        )}

        {titles.items.length > 0 && (
          <ul className="rm-titles-list" aria-label="Generated title suggestions">
            {titles.items.map((item, idx) => {
              const isSelected = activeTitle?.id === item.id;
              const isRegen = titles.regeneratingItemId === item.id;
              return (
                <li
                  key={item.id}
                  className={`rm-title-item${isSelected ? ' is-selected' : ''}`}
                >
                  <button
                    type="button"
                    className="rm-title-pick"
                    aria-pressed={isSelected}
                    onClick={() => {
                      onSelectModule('titles');
                      onSelectTitle(item.id);
                    }}
                  >
                    <span className="rm-title-dot" aria-hidden="true" />
                    <span className="rm-title-text">{item.text}</span>
                  </button>

                  <div className="rm-title-actions">
                    <button
                      type="button"
                      className="rm-micro-btn"
                      onClick={() => onCopyText(`Title ${idx + 1}`, item.text)}
                    >
                      Copy
                    </button>
                    <button
                      type="button"
                      className="rm-micro-btn"
                      disabled={isRegen}
                      onClick={() => onRegenerateTitleItem(item.id, idx)}
                    >
                      {isRegen ? '…' : 'Regen'}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* 2. DESCRIPTION */}
      <section className="rm-section" aria-labelledby="rm-desc-heading">
        <div className="rm-section__head">
          <h2 id="rm-desc-heading" className="rm-section__label">
            Description
          </h2>
          <div className="rm-section__actions">
            <button
              type="button"
              className="rm-text-btn"
              disabled={!description.value.trim()}
              onClick={() => onCopyText('Description', description.value)}
            >
              Copy
            </button>
            <button
              type="button"
              className="rm-text-btn"
              disabled={description.status === 'generating'}
              onClick={onGenerateDescription}
            >
              {description.status === 'generating' ? 'Drafting…' : 'Regenerate'}
            </button>
          </div>
        </div>

        {description.status === 'error' && (
          <div className="rm-error" role="alert">
            <span>{description.error ?? 'Description generation failed.'}</span>
            <button type="button" className="rm-text-btn" onClick={onGenerateDescription}>
              Retry
            </button>
          </div>
        )}

        {description.status === 'generating' && !description.value ? (
          <p className="rm-pending">Drafting release description…</p>
        ) : (
          <textarea
            ref={descRef}
            rows={3}
            className="rm-desc-editor"
            value={description.value}
            aria-label="Edit release description"
            placeholder="Write or regenerate your release description…"
            onFocus={() => onSelectModule('description')}
            onChange={(e) => onUpdateDescription(e.target.value)}
          />
        )}
      </section>

      {/* 3. HASHTAGS */}
      <section className="rm-section" aria-labelledby="rm-tags-heading">
        <div className="rm-section__head">
          <h2 id="rm-tags-heading" className="rm-section__label">
            Hashtags
          </h2>
          <div className="rm-section__actions">
            <button
              type="button"
              className="rm-text-btn"
              disabled={!hashtags.value.trim()}
              onClick={() => onCopyText('Hashtags', hashtags.value)}
            >
              Copy all
            </button>
            <button
              type="button"
              className="rm-text-btn"
              disabled={hashtags.status === 'generating'}
              onClick={onGenerateHashtags}
            >
              {hashtags.status === 'generating' ? 'Generating…' : 'Regenerate'}
            </button>
          </div>
        </div>

        {hashtags.status === 'error' && (
          <div className="rm-error" role="alert">
            <span>{hashtags.error ?? 'Hashtag generation failed.'}</span>
            <button type="button" className="rm-text-btn" onClick={onGenerateHashtags}>
              Retry
            </button>
          </div>
        )}

        {hashtags.status === 'generating' && !hashtags.value ? (
          <p className="rm-pending">Generating release hashtags…</p>
        ) : (
          <>
            <textarea
              ref={tagsRef}
              rows={1}
              className="rm-tags-editor"
              value={hashtags.value}
              aria-label="Edit hashtags"
              placeholder="#muselab #newrelease"
              onFocus={() => onSelectModule('hashtags')}
              onChange={(e) => onUpdateHashtags(e.target.value)}
            />

            {hashtagList.length > 0 && (
              <div className="rm-tag-pills" aria-label="Quick copy individual hashtags">
                {hashtagList.map((tag, idx) => (
                  <button
                    key={`${tag}-${idx}`}
                    type="button"
                    className="rm-tag-pill"
                    onClick={() => onCopyText(tag, tag)}
                    title={`Copy ${tag}`}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </section>

      {/* 4. ARTWORK & VIDEO FRAME CONTROLS */}
      <section className="rm-section" aria-labelledby="rm-cover-heading">
        <div className="rm-section__head">
          <div className="rm-section__heading-group">
            <h2 id="rm-cover-heading" className="rm-section__label">
              {formatCopy.heading}
            </h2>
            <span className="rm-source-badge" aria-label={`Active cover source: ${coverSourceLabel}`}>
              {coverSourceLabel}
            </span>
          </div>
          <div className="rm-section__actions">
            <button
              type="button"
              className="rm-text-btn"
              disabled={cover.status === 'generating'}
              onClick={() => onGenerateCover(cover.variations.length > 0 ? 3 : 1)}
            >
              {cover.status === 'generating'
                ? 'Generating…'
                : cover.variations.length > 0
                  ? 'Generate 3 More Variations'
                  : 'Generate AI Cover'}
            </button>
          </div>
        </div>

        {cover.status === 'error' && (
          <div className="rm-error" role="alert">
            <span>{cover.error ?? 'AI cover generation unavailable.'}</span>
          </div>
        )}

        {cover.variations.length > 0 && (
          <div className="rm-variations">
            {cover.variations.map((item, idx) => (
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
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif"
          hidden
          onChange={handleFileChange}
        />

        <div className="rm-cover-actions">
          <button
            type="button"
            className="rm-pill-btn"
            onClick={() => fileInputRef.current?.click()}
          >
            {cover.customUpload ? 'Replace Uploaded Cover' : 'Upload Custom Cover'}
          </button>

          {formatCopy.supportsFrameExtract && (
            <button
              type="button"
              className={`rm-pill-btn${showFramePicker ? ' is-open' : ''}`}
              aria-expanded={showFramePicker}
              onClick={() => setShowFramePicker((prev) => !prev)}
            >
              {showFramePicker ? 'Hide Video Picker' : 'Choose Video Frame'}
            </button>
          )}

          {cover.customUpload && (
            <button
              type="button"
              className="rm-text-btn"
              onClick={onRemoveCustomCover}
            >
              Remove upload
            </button>
          )}
        </div>

        {uploadError && (
          <p className="rm-error" role="alert">
            {uploadError}
          </p>
        )}

        {cover.customUpload && (
          <button
            type="button"
            className={`rm-upload-strip${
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

        {/* Live Video Preview + Synced Timeline Frame Picker */}
        {formatCopy.supportsFrameExtract && showFramePicker && (
          <div className="rm-frame-drawer" aria-label="Video frame selector">
            {mediaAsset?.kind === 'video' && videoUrl ? (
              <>
                <div className="rm-frame-preview">
                  <video
                    key={videoUrl}
                    ref={previewVideoRef}
                    src={videoUrl}
                    muted={isVideoMuted}
                    playsInline
                    preload="metadata"
                    className="rm-frame-video"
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
                      if (Number.isFinite(d) && d > 0) setDetectedDuration(d);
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
                    onCanPlay={() => setIsVideoReady(true)}
                    onTimeUpdate={(e) => setFrameTime(e.currentTarget.currentTime)}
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
                    <div className="rm-frame-overlay" role="status" aria-live="polite">
                      Loading video preview…
                    </div>
                  )}

                  {videoLoadError && (
                    <div className="rm-frame-overlay is-error" role="alert">
                      {videoLoadError}
                    </div>
                  )}
                </div>

                <div className="rm-frame-controls">
                  <button
                    type="button"
                    className="rm-frame-icon-btn"
                    disabled={!isVideoReady || Boolean(videoLoadError)}
                    aria-label={isVideoPlaying ? 'Pause video' : 'Play video'}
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
                    className="rm-frame-icon-btn"
                    disabled={!isVideoReady || Boolean(videoLoadError)}
                    aria-label={isVideoMuted ? 'Unmute video' : 'Mute video'}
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
                    value={videoDuration > 0 ? Math.min(frameTime, videoDuration) : 0}
                    onChange={(e) => handleSeekPreview(Number(e.target.value))}
                    aria-label="Seek video timeline"
                    className="rm-frame-slider"
                  />

                  <span className="rm-frame-time">
                    {formatDuration(frameTime)} / {formatDuration(videoDuration)}
                  </span>

                  <button
                    type="button"
                    className="rm-pill-btn is-solid"
                    disabled={isCapturingFrame || !isVideoReady || Boolean(videoLoadError)}
                    onClick={handleCaptureFrame}
                  >
                    {isCapturingFrame ? 'Capturing…' : 'Use Frame'}
                  </button>
                </div>
              </>
            ) : (
              <p className="rm-pending">
                Uploaded video is unavailable in this session. Re-attach it in Idea Machine.
              </p>
            )}

            {frameError && (
              <p className="rm-error" role="alert">
                {frameError}
              </p>
            )}

            {cover.videoFrames.length > 0 && (
              <div className="rm-frame-list">
                {cover.videoFrames.map((frame) => {
                  const isActive = cover.selectedId === frame.id;
                  return (
                    <div
                      key={frame.id}
                      className={`rm-frame-chip${isActive ? ' is-selected' : ''}`}
                    >
                      <button
                        type="button"
                        className="rm-frame-chip__btn"
                        onClick={() => {
                          onSelectModule('cover');
                          onSelectCover(frame.id);
                          const video = previewVideoRef.current;
                          if (video && !video.paused) video.pause();
                          if (
                            typeof frame.frameTimeSeconds === 'number' &&
                            Number.isFinite(frame.frameTimeSeconds)
                          ) {
                            handleSeekPreview(frame.frameTimeSeconds);
                          }
                        }}
                      >
                        {frame.imageUrl && (
                          <img src={frame.imageUrl} alt={frame.label} />
                        )}
                        <span>{formatDuration(frame.frameTimeSeconds ?? 0)}</span>
                      </button>
                      <button
                        type="button"
                        className="rm-frame-chip__del"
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
      </section>

      {/* 5. RELEASE ACTIONS */}
      <footer className="rm-footer">
        <div className="rm-footer__actions">
          <button
            type="button"
            className="rm-cta-primary"
            disabled={!assembledPackageText.trim()}
            onClick={() => onCopyText('Promotional package', assembledPackageText)}
          >
            Copy Full Package
          </button>

          <button
            type="button"
            className="rm-cta-secondary"
            disabled={isSavingProject}
            onClick={() => void onSaveProject()}
          >
            {isSavingProject
              ? 'Saving…'
              : savedProjectId
                ? 'Update Project'
                : 'Save Project'}
          </button>
        </div>

        <span className="rm-footer__meta">
          Cover: {coverSourceLabel}
        </span>
      </footer>
    </div>
  );
}

export default ReleaseMetadata;
