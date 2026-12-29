import { useCallback, useRef, type PointerEvent } from 'react';
import './GenerateButton.css';

export interface GenerateButtonProps {
  disabled: boolean;
  isSubmitting?: boolean;
  onClick: () => void;
}

/**
 * Prominent final CTA inspired by React Bits Specular Button.
 * Contains strictly the heading and Generate Content button.
 */
export function GenerateButton({
  disabled,
  isSubmitting = false,
  onClick
}: GenerateButtonProps) {
  const btnRef = useRef<HTMLButtonElement>(null);

  const handlePointerMove = useCallback(
    (e: PointerEvent<HTMLButtonElement>) => {
      if (disabled) return;
      const el = btnRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const px = ((e.clientX - rect.left) / rect.width) * 100;
      const py = ((e.clientY - rect.top) / rect.height) * 100;
      el.style.setProperty('--spec-x', `${px.toFixed(1)}%`);
      el.style.setProperty('--spec-y', `${py.toFixed(1)}%`);
    },
    [disabled]
  );

  return (
    <div className="im-gen">
      <h2 className="im-gen__title">Ready to shape your release?</h2>

      <div className="im-gen__actions">
        <button
          ref={btnRef}
          type="button"
          className={`im-specular-btn${disabled ? ' is-disabled' : ''}${isSubmitting ? ' is-submitting' : ''}`}
          disabled={disabled || isSubmitting}
          onClick={onClick}
          onPointerMove={handlePointerMove}
        >
          <span className="im-specular-btn__ring" aria-hidden="true" />
          <span className="im-specular-btn__surface" aria-hidden="true" />
          <span className="im-specular-btn__sheen" aria-hidden="true" />
          <span className="im-specular-btn__label">
            {isSubmitting ? 'Preparing…' : 'Generate Content'}
          </span>
        </button>
      </div>
    </div>
  );
}

export default GenerateButton;
