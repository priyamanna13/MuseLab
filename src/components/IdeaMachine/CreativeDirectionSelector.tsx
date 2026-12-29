import { useEffect, useRef, useState } from 'react';
import type { CreativeDirectionOption } from '../../types/ideaMachine';
import { OTHER_DIRECTION_ID } from '../../data/ideaMachineConfig';
import JellyRadioGroup from './JellyRadioGroup';
import './CreativeDirectionSelector.css';

export interface CreativeDirectionSelectorProps {
  options: CreativeDirectionOption[];
  selectedDirections: string[];
  otherDirection: string;
  customInstructions: string;
  isActive: boolean;
  onToggleDirection: (directionId: string) => void;
  onOtherDirectionChange: (value: string) => void;
  onCustomInstructionsChange: (value: string) => void;
  onContinue: () => void;
  onEdit: () => void;
}

export function CreativeDirectionSelector({
  options,
  selectedDirections,
  otherDirection,
  customInstructions,
  isActive,
  onToggleDirection,
  onOtherDirectionChange,
  onCustomInstructionsChange,
  onContinue,
  onEdit
}: CreativeDirectionSelectorProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const otherInputRef = useRef<HTMLInputElement>(null);
  const settleTimerRef = useRef<number | null>(null);
  const [isSettling, setIsSettling] = useState(false);

  const hasOther = selectedDirections.includes(OTHER_DIRECTION_ID);

  useEffect(() => {
    if (isActive && hasOther && otherInputRef.current) {
      otherInputRef.current.focus({ preventScroll: true });
    }
  }, [isActive, hasOther]);

  useEffect(() => {
    return () => {
      if (settleTimerRef.current) {
        window.clearTimeout(settleTimerRef.current);
      }
    };
  }, []);

  const resolvedLabels = selectedDirections
    .map((id) => {
      if (id === OTHER_DIRECTION_ID) {
        return otherDirection.trim() ? `Other: ${otherDirection.trim()}` : 'Other';
      }
      return options.find((o) => o.id === id)?.label ?? id;
    })
    .filter(Boolean);

  const isValid =
    selectedDirections.length > 0 &&
    (!hasOther || otherDirection.trim().length > 0);

  const handleContinueClick = () => {
    if (!isValid || isSettling) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (reduced) {
      onContinue();
      return;
    }

    // Measure current height and smoothly collapse the entire direction section
    // while unselected pills fade and shrink out.
    const el = rootRef.current;
    if (el && typeof el.animate === 'function') {
      const fromHeight = el.getBoundingClientRect().height;
      el.style.overflow = 'hidden';
      el.animate(
        [
          { height: `${fromHeight}px`, opacity: 1 },
          { height: `${Math.min(fromHeight, 56)}px`, opacity: 0.96 }
        ],
        {
          duration: 450,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
        }
      );
    }

    setIsSettling(true);
    settleTimerRef.current = window.setTimeout(() => {
      if (el) el.style.overflow = '';
      setIsSettling(false);
      onContinue();
    }, 450);
  };

  if (!isActive && resolvedLabels.length > 0) {
    return (
      <div className="im-dir-settled">
        <div className="im-board-pills">
          {resolvedLabels.map((label) => (
            <button
              key={label}
              type="button"
              className="im-board-pill"
              onClick={onEdit}
            >
              {label}
            </button>
          ))}
        </div>
        {customInstructions.trim() && (
          <p className="im-dir-settled__note">{customInstructions.trim()}</p>
        )}
      </div>
    );
  }

  return (
    <div ref={rootRef} className={`im-dir${isSettling ? ' is-settling' : ''}`}>
      <JellyRadioGroup
        ariaLabel="Creative direction"
        options={options}
        multiple
        values={selectedDirections}
        collapsed={isSettling}
        onToggle={onToggleDirection}
      />

      {hasOther && (
        <div className="im-dir__other">
          <label htmlFor="idea-other-direction" className="im-dir__other-label">
            Describe your creative direction
          </label>
          <input
            ref={otherInputRef}
            id="idea-other-direction"
            type="text"
            className="im-dir__other-input"
            value={otherDirection}
            maxLength={120}
            placeholder="e.g., Documentary-raw, vintage analog, surrealist..."
            onChange={(e) => onOtherDirectionChange(e.target.value)}
          />
        </div>
      )}

      <div className="im-dir__extra">
        <label htmlFor="idea-custom-instructions" className="im-dir__extra-label">
          Anything specific you want the AI to follow?
          <span className="im-dir__optional">Optional</span>
        </label>
        <textarea
          id="idea-custom-instructions"
          className="im-dir__textarea"
          rows={3}
          maxLength={600}
          value={customInstructions}
          placeholder="Tone preferences, keywords to include or avoid, release context, inspirations..."
          onChange={(e) => onCustomInstructionsChange(e.target.value)}
        />
      </div>

      <div className="im-dir__footer">
        <button
          type="button"
          className="im-continue-btn"
          disabled={!isValid || isSettling}
          onClick={handleContinueClick}
        >
          Continue
        </button>
      </div>
    </div>
  );
}

export default CreativeDirectionSelector;
