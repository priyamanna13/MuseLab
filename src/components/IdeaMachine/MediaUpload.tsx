import {
  useCallback,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent
} from 'react';
import {
  formatDuration,
  localMediaUploadService,
  MEDIA_RULES_BY_CATEGORY,
  validateMediaFile
} from '../../services/mediaUploadService';
import type {
  MediaAssetReference,
  MediaUploadStatus,
  ProjectCategory
} from '../../types/ideaMachine';
import './MediaUpload.css';

export interface MediaUploadProps {
  category: ProjectCategory;
  asset: MediaAssetReference | null;
  compatibilityError: string | null;
  isActive: boolean;
  onAssetChange: (asset: MediaAssetReference | null) => void;
  onContinue: () => void;
}

export function MediaUpload({
  category,
  asset,
  compatibilityError,
  isActive,
  onAssetChange,
  onContinue
}: MediaUploadProps) {
  const rules = MEDIA_RULES_BY_CATEGORY[category];
  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  const [status, setStatus] = useState<MediaUploadStatus>(
    asset ? 'completed' : 'empty'
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState<number | null>(
    asset?.durationSeconds ?? null
  );

  const activeError = compatibilityError ?? errorMessage;
  const effectiveStatus: MediaUploadStatus = activeError
    ? 'error'
    : status === 'dragging' || status === 'validating' || status === 'processing'
      ? status
      : asset
        ? 'completed'
        : 'empty';

  const handleFile = useCallback(
    async (file: File) => {
      setErrorMessage(null);
      setStatus('validating');

      const validation = validateMediaFile(file, category);
      if (!validation.valid) {
        setStatus('error');
        setErrorMessage(validation.error ?? 'Unsupported file.');
        return;
      }

      setStatus('processing');

      try {
        const nextAsset = await localMediaUploadService.prepare(file, category);
        if (asset) {
          localMediaUploadService.release(asset);
        }
        setIsPlaying(false);
        setCurrentTime(0);
        setAudioDuration(nextAsset.durationSeconds);
        setStatus('completed');
        onAssetChange(nextAsset);
      } catch (err) {
        setStatus('error');
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to read the selected file.'
        );
      }
    },
    [asset, category, onAssetChange]
  );

  const handleInputChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (file) {
        void handleFile(file);
      }
    },
    [handleFile]
  );

  const handleDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setStatus((prev) => (prev === 'dragging' ? prev : 'dragging'));
  }, []);

  const handleDragLeave = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setStatus(asset ? 'completed' : 'empty');
    },
    [asset]
  );

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      const file = e.dataTransfer.files?.[0];
      if (file) {
        void handleFile(file);
      } else {
        setStatus(asset ? 'completed' : 'empty');
      }
    },
    [asset, handleFile]
  );

  const handleRemove = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    if (asset) {
      localMediaUploadService.release(asset);
    }
    setIsPlaying(false);
    setCurrentTime(0);
    setErrorMessage(null);
    setStatus('empty');
    onAssetChange(null);
  }, [asset, onAssetChange]);

  const toggleAudioPlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      void audio.play();
    } else {
      audio.pause();
    }
  }, []);

  const openFilePicker = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const audioProgressPct =
    audioDuration && audioDuration > 0
      ? Math.min(100, (currentTime / audioDuration) * 100)
      : 0;

  const hiddenInput = (
    <input
      ref={fileInputRef}
      type="file"
      accept={rules.accept}
      className="im-upload__native"
      tabIndex={-1}
      onChange={handleInputChange}
    />
  );

  // Compact completed state inside the open editorial project canvas
  if (!isActive && asset && !activeError) {
    return (
      <div className="im-upload-compact">
        {hiddenInput}

        {asset.kind === 'video' ? (
          <div className="im-upload-compact__thumb">
            <video
              src={asset.objectUrl}
              muted
              playsInline
              preload="metadata"
              className="im-upload-compact__video"
            />
          </div>
        ) : (
          <button
            type="button"
            className="im-upload-compact__play"
            aria-label={isPlaying ? 'Pause audio preview' : 'Play audio preview'}
            onClick={toggleAudioPlay}
          >
            {isPlaying ? '❚❚' : '▶'}
          </button>
        )}

        <div className="im-upload-compact__info">
          <span className="im-upload-compact__name" title={asset.fileName}>
            {asset.fileName}
          </span>
          <span className="im-upload-compact__meta">
            <span>{asset.extension}</span>
            <span className="im-upload__dot" aria-hidden="true">·</span>
            <span>{asset.sizeLabel}</span>
            <span className="im-upload__dot" aria-hidden="true">·</span>
            <span>Selected locally</span>
          </span>
        </div>

        <div className="im-upload-compact__actions">
          <button
            type="button"
            className="im-upload__inline-btn"
            onClick={openFilePicker}
          >
            Replace
          </button>
          <button
            type="button"
            className="im-upload__inline-btn im-upload__inline-btn--muted"
            onClick={handleRemove}
          >
            Remove
          </button>
        </div>

        {asset.kind === 'audio' && (
          <audio
            ref={audioRef}
            src={asset.objectUrl}
            preload="metadata"
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onEnded={() => {
              setIsPlaying(false);
              setCurrentTime(0);
            }}
            onLoadedMetadata={(e) => {
              const d = e.currentTarget.duration;
              if (Number.isFinite(d)) setAudioDuration(d);
            }}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="im-upload">
      {hiddenInput}

      {!asset || activeError ? (
        <div
          className={`im-upload__dropzone is-${effectiveStatus}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={openFilePicker}
          role="button"
          tabIndex={0}
          aria-label={`${
            rules.kind === 'video' ? 'Bring your footage in.' : 'Bring your sound in.'
          } ${
            rules.kind === 'video'
              ? 'Drop your video file here, or browse files.'
              : 'Drop your audio track here, or browse files.'
          }`}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              openFilePicker();
            }
          }}
        >
          <div className="im-upload__icon" aria-hidden="true">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M12 16V4m0 0-4.5 4.5M12 4l4.5 4.5M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <div className="im-upload__copy">
            <p className="im-upload__heading">
              {rules.kind === 'video'
                ? 'Bring your footage in.'
                : 'Bring your sound in.'}
            </p>
            <p className="im-upload__sub">
              {effectiveStatus === 'dragging'
                ? 'Release to select file.'
                : effectiveStatus === 'validating'
                  ? 'Checking file format and size…'
                  : effectiveStatus === 'processing'
                    ? 'Preparing local preview…'
                    : rules.kind === 'video'
                      ? 'Drop your video file here, or browse files.'
                      : 'Drop your audio track here, or browse files.'}
            </p>
          </div>

          {(effectiveStatus === 'validating' || effectiveStatus === 'processing') && (
            <div className="im-upload__progress" aria-hidden="true">
              <div className="im-upload__progress-bar" />
            </div>
          )}

          <p className="im-upload__formats">
            {rules.extensions.map((e) => e.toUpperCase()).join(' · ')}
          </p>
        </div>
      ) : (
        <div className="im-upload__preview">
          <div className="im-upload__preview-head">
            <div className="im-upload__preview-meta-wrap">
              <span className="im-upload__file-name" title={asset.fileName}>
                {asset.fileName}
              </span>
              <span className="im-upload__file-sub">
                <span>{asset.extension}</span>
                <span className="im-upload__dot" aria-hidden="true">·</span>
                <span>{asset.sizeLabel}</span>
                <span className="im-upload__dot" aria-hidden="true">·</span>
                <span>Selected locally</span>
              </span>
            </div>

            <div className="im-upload__preview-actions">
              <button
                type="button"
                className="im-upload__inline-btn"
                onClick={openFilePicker}
              >
                Replace
              </button>
              <button
                type="button"
                className="im-upload__inline-btn im-upload__inline-btn--muted"
                onClick={handleRemove}
              >
                Remove
              </button>
            </div>
          </div>

          {asset.kind === 'audio' ? (
            <div className="im-upload__player">
              <button
                type="button"
                className="im-upload__play-btn"
                aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
                onClick={toggleAudioPlay}
              >
                {isPlaying ? '❚❚' : '▶'}
              </button>

              <div className="im-upload__track">
                <div
                  className="im-upload__track-fill"
                  style={{ width: `${audioProgressPct}%` }}
                />
              </div>

              <span className="im-upload__time">
                {formatDuration(currentTime)} / {formatDuration(audioDuration)}
              </span>

              <audio
                ref={audioRef}
                src={asset.objectUrl}
                preload="metadata"
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onEnded={() => {
                  setIsPlaying(false);
                  setCurrentTime(0);
                }}
                onLoadedMetadata={(e) => {
                  const d = e.currentTarget.duration;
                  if (Number.isFinite(d)) setAudioDuration(d);
                }}
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              />
            </div>
          ) : (
            <div className="im-upload__video-wrap">
              <video
                src={asset.objectUrl}
                controls
                playsInline
                preload="metadata"
                className="im-upload__video"
              />
            </div>
          )}
        </div>
      )}

      {activeError && (
        <p className="im-upload__error" role="alert">
          {activeError}
        </p>
      )}

      {isActive && (
        <div className="im-upload__footer">
          <button
            type="button"
            className="im-continue-btn"
            disabled={!asset || Boolean(activeError)}
            onClick={onContinue}
          >
            Continue
          </button>
        </div>
      )}
    </div>
  );
}

export default MediaUpload;
