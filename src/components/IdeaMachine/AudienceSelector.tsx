import { useEffect, useRef, useState } from 'react';
import type { AudienceOption } from '../../types/ideaMachine';
import './AudienceSelector.css';

export const CUSTOM_AUDIENCE_ID = 'custom';

export interface AudienceSelectorProps {
  options: AudienceOption[];
  selectedAudienceId: string | null;
  customAudience: string;
  isActive: boolean;
  onSelectAudience: (id: string) => void;
  onCustomAudienceChange: (value: string) => void;
  onContinue: (audienceId?: string) => void;
  onEdit: () => void;
}

export function AudienceSelector({
  options,
  selectedAudienceId,
  customAudience,
  isActive,
  onSelectAudience,
  onCustomAudienceChange,
  onContinue,
  onEdit
}: AudienceSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const customInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isActive && selectedAudienceId === CUSTOM_AUDIENCE_ID && customInputRef.current) {
      customInputRef.current.focus({ preventScroll: true });
    }
  }, [isActive, selectedAudienceId]);

  const selectedOption = options.find((opt) => opt.id === selectedAudienceId);
  const isCustom = selectedAudienceId === CUSTOM_AUDIENCE_ID;
  const resolvedLabel = isCustom
    ? customAudience.trim()
    : selectedOption?.label ?? '';
  const hasValue = resolvedLabel.length > 0;

  if (!isActive && hasValue) {
    return (
      <div className="im-board-pills">
        <button type="button" className="im-board-pill" onClick={onEdit}>
          {resolvedLabel}
        </button>
      </div>
    );
  }

  const triggerLabel = isCustom
    ? customAudience.trim() || 'Custom audience'
    : selectedOption?.label ?? 'Select target audience';

  return (
    <div className="im-aud" ref={rootRef}>
      <div className="im-aud__control">
        <button
          type="button"
          className={`im-aud__trigger${isOpen ? ' is-open' : ''}${hasValue ? ' has-value' : ''}`}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((prev) => !prev)}
        >
          <span className="im-aud__trigger-text">{triggerLabel}</span>
          <span className="im-aud__chevron" aria-hidden="true">
            ⌄
          </span>
        </button>

        {isOpen && (
          <div className="im-aud__menu" role="listbox" aria-label="Target audience">
            {options.map((opt, idx) => {
              const active = selectedAudienceId === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  className={`im-aud__row${active ? ' is-selected' : ''}`}
                  style={{ '--row-index': idx } as React.CSSProperties}
                  onClick={() => {
                    onSelectAudience(opt.id);
                    setIsOpen(false);
                    // Single-select predefined audience advances immediately (no Continue needed)
                    onContinue(opt.id);
                  }}
                >
                  <span className="im-aud__row-main">
                    <span className="im-aud__row-label">{opt.label}</span>
                    <span className="im-aud__row-desc">{opt.description}</span>
                  </span>
                  {active && (
                    <span className="im-aud__row-mark" aria-hidden="true">
                      ✓
                    </span>
                  )}
                </button>
              );
            })}

            <button
              type="button"
              role="option"
              aria-selected={isCustom}
              className={`im-aud__row im-aud__row--custom${isCustom ? ' is-selected' : ''}`}
              style={{ '--row-index': options.length } as React.CSSProperties}
              onClick={() => {
                onSelectAudience(CUSTOM_AUDIENCE_ID);
                setIsOpen(false);
              }}
            >
              <span className="im-aud__row-main">
                <span className="im-aud__row-label">Custom audience</span>
                <span className="im-aud__row-desc">
                  Define a specific community or niche
                </span>
              </span>
              {isCustom && (
                <span className="im-aud__row-mark" aria-hidden="true">
                  ✓
                </span>
              )}
            </button>
          </div>
        )}
      </div>

      {isCustom && (
        <>
          <div className="im-aud__custom-wrap">
            <label htmlFor="idea-custom-audience" className="im-aud__custom-label">
              Describe your audience
            </label>
            <input
              ref={customInputRef}
              id="idea-custom-audience"
              type="text"
              className="im-aud__custom-input"
              value={customAudience}
              maxLength={120}
              placeholder="e.g., Late-night lo-fi listeners, independent cinema fans…"
              onChange={(e) => onCustomAudienceChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && hasValue) {
                  e.preventDefault();
                  onContinue(CUSTOM_AUDIENCE_ID);
                }
              }}
            />
          </div>

          <div>
            <button
              type="button"
              className="im-continue-btn"
              disabled={!hasValue}
              onClick={() => onContinue(CUSTOM_AUDIENCE_ID)}
            >
              Continue
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export default AudienceSelector;
