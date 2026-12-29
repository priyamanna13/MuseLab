import { useEffect, useRef } from 'react';
import './CreativeBriefInput.css';

export interface CreativeBriefInputProps {
  value: string;
  isActive: boolean;
  onChange: (value: string) => void;
  onContinue: () => void;
  onEdit: () => void;
}

const MAX_LENGTH = 1200;

export function CreativeBriefInput({
  value,
  isActive,
  onChange,
  onContinue,
  onEdit
}: CreativeBriefInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const canContinue = value.trim().length >= 8;

  useEffect(() => {
    if (isActive && textareaRef.current) {
      const id = window.setTimeout(() => {
        textareaRef.current?.focus({ preventScroll: true });
      }, 200);
      return () => window.clearTimeout(id);
    }
  }, [isActive]);

  if (!isActive) {
    return (
      <button type="button" className="im-board-body" onClick={onEdit}>
        {value.trim()}
      </button>
    );
  }

  return (
    <div className="im-brief">
      <div className="im-brief__head">
        <label htmlFor="idea-creative-brief" className="im-brief__prompt">
          Tell us the story behind your idea.
        </label>
        <span className="im-brief__count" aria-live="polite">
          {value.length} / {MAX_LENGTH}
        </span>
      </div>

      <div className="im-brief__box">
        <textarea
          ref={textareaRef}
          id="idea-creative-brief"
          className="im-brief__textarea"
          value={value}
          rows={5}
          maxLength={MAX_LENGTH}
          placeholder="Describe the concept, story, theme or feeling behind your project..."
          onChange={(e) => onChange(e.target.value)}
        />
      </div>

      <div className="im-brief__footer">
        {!canContinue && (
          <span className="im-brief__hint">At least 8 characters to continue.</span>
        )}
        <button
          type="button"
          className="im-continue-btn"
          disabled={!canContinue}
          onClick={onContinue}
        >
          Continue
        </button>
      </div>
    </div>
  );
}

export default CreativeBriefInput;
