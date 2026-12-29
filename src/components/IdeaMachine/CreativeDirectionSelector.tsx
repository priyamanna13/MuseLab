import { useEffect, useRef } from 'react';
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
  const otherInputRef = useRef<HTMLInputElement>(null);

  const hasOther = selectedDirections.includes(OTHER_DIRECTION_ID);

  useEffect(() => {
    if (isActive && hasOther && otherInputRef.current) {
      otherInputRef.current.focus({ preventScroll: true });
    }
  }, [isActive, hasOther]);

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
    if (!isValid) return;
    onContinue();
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
    <div className="im-dir">
      <JellyRadioGroup
        ariaLabel="Creative direction"
        options={options}
        multiple
        values={selectedDirections}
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
          disabled={!isValid}
          onClick={handleContinueClick}
        >
          Continue
        </button>
      </div>
    </div>
  );
}

export default CreativeDirectionSelector;
