import { useEffect, useRef } from 'react';
import './ProjectNameInput.css';

export interface ProjectNameInputProps {
  value: string;
  isActive: boolean;
  onChange: (value: string) => void;
  onContinue: () => void;
  onEdit: () => void;
}

export function ProjectNameInput({
  value,
  isActive,
  onChange,
  onContinue,
  onEdit
}: ProjectNameInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const canContinue = value.trim().length > 0;

  useEffect(() => {
    if (isActive && inputRef.current) {
      const id = window.setTimeout(() => {
        inputRef.current?.focus({ preventScroll: true });
      }, 200);
      return () => window.clearTimeout(id);
    }
  }, [isActive]);

  if (!isActive) {
    return (
      <button
        type="button"
        className="im-board-title"
        onClick={onEdit}
      >
        {value.trim() || 'Untitled project'}
      </button>
    );
  }

  return (
    <div className="im-name">
      <div className="im-name__field-wrap">
        <label htmlFor="idea-project-name" className="im-name__prompt">
          What are we calling this project?
        </label>
        <input
          ref={inputRef}
          id="idea-project-name"
          type="text"
          className="im-name__input"
          value={value}
          placeholder="Enter your project name..."
          maxLength={100}
          autoComplete="off"
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && canContinue) {
              e.preventDefault();
              onContinue();
            }
          }}
        />
        <span className="im-name__underline" aria-hidden="true" />
      </div>

      <div className="im-name__footer">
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

export default ProjectNameInput;
