import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent
} from 'react';
import type { MoodOption } from '../../types/ideaMachine';
import './MoodSelector.css';

export const CUSTOM_MOOD_ID = '__custom_mood__';

export interface MoodSelectorProps {
  moods: MoodOption[];
  selectedMood: string | null;
  customMood: string;
  isActive: boolean;
  onSelect: (moodId: string) => void;
  onCustomMoodChange: (value: string) => void;
  onContinue: (moodId?: string) => void;
  onRequestChange: () => void;
}

interface MoodTileProps {
  mood: MoodOption;
  index: number;
  isSelected: boolean;
  isDimmed: boolean;
  isCoarsePointer: boolean;
  onSelect: (moodId: string, el: HTMLButtonElement | null) => void;
}

function MoodTile({
  mood,
  index,
  isSelected,
  isDimmed,
  isCoarsePointer,
  onSelect
}: MoodTileProps) {
  const tileRef = useRef<HTMLButtonElement>(null);

  const [isPressed, setIsPressed] = useState(false);

  const handlePointerMove = useCallback(
    (e: PointerEvent<HTMLButtonElement>) => {
      if (isDimmed) return;
      const el = tileRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const px = ((e.clientX - rect.left) / rect.width) * 100;
      const py = ((e.clientY - rect.top) / rect.height) * 100;
      el.style.setProperty('--mx', `${px.toFixed(1)}%`);
      el.style.setProperty('--my', `${py.toFixed(1)}%`);
      el.style.setProperty('--mo', '1');
    },
    [isDimmed]
  );

  const handlePointerDown = useCallback(
    (e: PointerEvent<HTMLButtonElement>) => {
      if (isDimmed) return;
      const el = tileRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const px = ((e.clientX - rect.left) / rect.width) * 100;
        const py = ((e.clientY - rect.top) / rect.height) * 100;
        el.style.setProperty('--mx', `${px.toFixed(1)}%`);
        el.style.setProperty('--my', `${py.toFixed(1)}%`);
      }
      el.style.setProperty('--mo', '1');
      setIsPressed(true);
    },
    [isDimmed]
  );

  const handlePointerRelease = useCallback(() => {
    setIsPressed(false);
    const el = tileRef.current;
    if (!el || isSelected || isCoarsePointer) return;
    el.style.setProperty('--mo', '0');
  }, [isSelected, isCoarsePointer]);

  const handlePointerLeave = useCallback(() => {
    setIsPressed(false);
    const el = tileRef.current;
    if (!el || isCoarsePointer) return;
    el.style.setProperty('--mo', '0');
  }, [isCoarsePointer]);

  return (
    <button
      ref={tileRef}
      type="button"
      className={`im-mood-tile${isSelected ? ' is-selected' : ''}${
        isPressed ? ' is-pressed' : ''
      }${isDimmed ? ' is-collapsing' : ''}`}
      style={
        {
          '--mood-tint': mood.accentTint,
          transitionDelay: isDimmed ? `${Math.min(index * 14, 98)}ms` : '0ms'
        } as React.CSSProperties
      }
      aria-pressed={isSelected}
      aria-hidden={isDimmed || undefined}
      tabIndex={isDimmed ? -1 : 0}
      onClick={() => onSelect(mood.id, tileRef.current)}
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerRelease}
      onPointerCancel={handlePointerRelease}
      onPointerLeave={handlePointerLeave}
    >
      <img
        src={mood.image}
        alt={mood.alt}
        className="im-mood-tile__img im-mood-tile__img--base"
        draggable={false}
      />
      <img
        src={mood.image}
        alt=""
        aria-hidden="true"
        className="im-mood-tile__img im-mood-tile__img--chroma"
        draggable={false}
      />
      <div className="im-mood-tile__tint" aria-hidden="true" />
      <div className="im-mood-tile__scrim" aria-hidden="true" />
      <div className="im-mood-tile__spotlight" aria-hidden="true" />
      <div className="im-mood-tile__content">
        <span className="im-mood-tile__label">{mood.label}</span>
        <span className="im-mood-tile__tone">{mood.tone}</span>
      </div>
      <span className="im-mood-tile__border" aria-hidden="true" />
    </button>
  );
}

// MoodSelector uses live FLIP + measured container height animation (zero hardcoded pause)

/**
 * Single continuous layout-aware Mood selector:
 * Measures the live Chroma Grid height, animates it smoothly to the exact
 * settled banner height (176px) while unselected tiles stagger-fade out,
 * and glides the selected tile into place via FLIP for a seamless transformation.
 */
export function MoodSelector({
  moods,
  selectedMood,
  customMood,
  isActive,
  onSelect,
  onCustomMoodChange,
  onContinue,
  onRequestChange
}: MoodSelectorProps) {
  const customInputId = useId();
  const isCustomSelected = selectedMood === CUSTOM_MOOD_ID;
  const isMoodValid =
    selectedMood !== null &&
    (!isCustomSelected || customMood.trim().length > 0);
  const [isCoarsePointer, setIsCoarsePointer] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(pointer: coarse)').matches
      : false
  );
  const [phase, setPhase] = useState<'grid' | 'collapsed'>(() =>
    isActive || selectedMood === null ? 'grid' : 'collapsed'
  );
  const [prevIsActive, setPrevIsActive] = useState(isActive);
  if (isActive !== prevIsActive) {
    setPrevIsActive(isActive);
    if (isActive) {
      setPhase('grid');
    }
  }

  const clipRef = useRef<HTMLDivElement>(null);
  const flipRectRef = useRef<DOMRect | null>(null);
  const flipContainerHeightRef = useRef<number | null>(null);
  const settledRef = useRef<HTMLButtonElement | null>(null);
  const confirmRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(pointer: coarse)');
    const onChange = (e: MediaQueryListEvent) => setIsCoarsePointer(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const runFlipIntoSettled = useCallback(() => {
    const fromRect = flipRectRef.current;
    const fromHeight = flipContainerHeightRef.current;
    const target = settledRef.current;
    const container = confirmRef.current;
    if (!fromRect || !target) return;
    flipRectRef.current = null;
    flipContainerHeightRef.current = null;

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced || typeof target.animate !== 'function') return;

    const finalRect = target.getBoundingClientRect();
    if (finalRect.width === 0 || finalRect.height === 0) return;

    const dx = fromRect.left - finalRect.left;
    const dy = fromRect.top - finalRect.top;
    const sx = fromRect.width / finalRect.width;
    const sy = fromRect.height / finalRect.height;

    const DURATION = 420;
    const EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';

    // Simultaneously animate the surrounding container height so layout reflow
    // moves in lockstep with the expanding selected tile (one continuous motion).
    if (container && fromHeight && fromHeight > finalRect.height && typeof container.animate === 'function') {
      const targetHeight = container.getBoundingClientRect().height;
      if (Math.abs(fromHeight - targetHeight) > 2) {
        container.style.overflow = 'hidden';
        const cAnim = container.animate(
          [{ height: `${fromHeight}px` }, { height: `${targetHeight}px` }],
          { duration: DURATION, easing: EASING }
        );
        cAnim.onfinish = () => {
          container.style.overflow = '';
        };
      }
    }

    target.style.transformOrigin = 'top left';
    const anim = target.animate(
      [
        {
          transform: `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`,
          opacity: 0.96
        },
        {
          transform: 'translate3d(0, 0, 0) scale(1, 1)',
          opacity: 1
        }
      ],
      {
        duration: DURATION,
        easing: EASING
      }
    );
    anim.onfinish = () => {
      target.style.transformOrigin = '';
    };
  }, []);

  useLayoutEffect(() => {
    if (phase === 'collapsed' || (!isActive && selectedMood)) {
      runFlipIntoSettled();
    }
  }, [phase, isActive, selectedMood, runFlipIntoSettled]);

  const handleTileSelect = useCallback(
    (moodId: string, el: HTMLButtonElement | null) => {
      if (el) {
        flipRectRef.current = el.getBoundingClientRect();
      }
      if (clipRef.current) {
        flipContainerHeightRef.current = clipRef.current.getBoundingClientRect().height;
      }
      onSelect(moodId);
      setPhase('collapsed');
      // Auto-advance immediately for predefined single-select mood tiles (no Continue needed)
      onContinue(moodId);
    },
    [onSelect, onContinue]
  );

  const handleExpandOptions = useCallback(() => {
    setPhase('grid');
  }, []);

  const handleContinueClick = useCallback(() => {
    if (settledRef.current) {
      flipRectRef.current = settledRef.current.getBoundingClientRect();
    }
    onContinue(selectedMood ?? undefined);
  }, [onContinue, selectedMood]);

  const activeMood = moods.find((m) => m.id === selectedMood) ?? null;

  if (!isActive && isCustomSelected && customMood.trim()) {
    return (
      <button
        ref={settledRef}
        type="button"
        className="im-mood__settled im-mood__settled--custom"
        onClick={() => {
          handleExpandOptions();
          onRequestChange();
        }}
      >
        <div className="im-mood__settled-content">
          <span className="im-mood__settled-label">{customMood.trim()}</span>
          <span className="im-mood__settled-tone">Custom mood</span>
        </div>
      </button>
    );
  }

  if (!isActive && activeMood) {
    return (
      <button
        ref={settledRef}
        type="button"
        className="im-mood__settled"
        style={{ '--mood-tint': activeMood.accentTint } as React.CSSProperties}
        onClick={() => {
          handleExpandOptions();
          onRequestChange();
        }}
      >
        <img
          src={activeMood.image}
          alt={activeMood.alt}
          className="im-mood__settled-img"
          draggable={false}
        />
        <div className="im-mood__settled-tint" aria-hidden="true" />
        <div className="im-mood__settled-scrim" aria-hidden="true" />
        <div className="im-mood__settled-content">
          <span className="im-mood__settled-label">{activeMood.label}</span>
          <span className="im-mood__settled-tone">{activeMood.tone}</span>
        </div>
      </button>
    );
  }

  if (phase === 'collapsed' && activeMood) {
    return (
      <div ref={confirmRef} className="im-mood__confirm">
        <button
          ref={settledRef}
          type="button"
          className="im-mood__settled im-mood__settled--confirm"
          style={{ '--mood-tint': activeMood.accentTint } as React.CSSProperties}
          onClick={handleExpandOptions}
          aria-label={`${activeMood.label} (${activeMood.tone}). Tap to change mood.`}
        >
          <img
            src={activeMood.image}
            alt={activeMood.alt}
            className="im-mood__settled-img"
            draggable={false}
          />
          <div className="im-mood__settled-tint" aria-hidden="true" />
          <div className="im-mood__settled-scrim" aria-hidden="true" />
          <div className="im-mood__settled-content">
            <span className="im-mood__settled-label">{activeMood.label}</span>
            <span className="im-mood__settled-tone">{activeMood.tone}</span>
          </div>
        </button>
      </div>
    );
  }

  return (
    <div className={`im-mood__wrapper is-phase-${phase}`}>
      <div ref={clipRef} className="im-mood__grid-clip">
        <div className="im-mood__grid" role="group" aria-label="Project mood">
          {moods.map((mood, idx) => {
            const isSelected = selectedMood === mood.id;
            return (
              <MoodTile
                key={mood.id}
                mood={mood}
                index={idx}
                isSelected={isSelected}
                isDimmed={false}
                isCoarsePointer={isCoarsePointer}
                onSelect={handleTileSelect}
              />
            );
          })}

          <button
            type="button"
            className={`im-mood-tile im-mood-tile--custom${
              isCustomSelected ? ' is-selected' : ''
            }`}
            aria-pressed={isCustomSelected}
            onClick={() => {
              onSelect(CUSTOM_MOOD_ID);
              setPhase('grid');
            }}
          >
            <div className="im-mood-tile__content">
              <span className="im-mood-tile__label">+ Custom Mood</span>
              <span className="im-mood-tile__tone">Describe your own</span>
            </div>
            <span className="im-mood-tile__border" aria-hidden="true" />
          </button>
        </div>
      </div>

      {isCustomSelected && (
        <>
          <div className="im-mood-custom">
            <label htmlFor={customInputId} className="im-mood-custom__label">
              Custom mood
            </label>
            <input
              id={customInputId}
              type="text"
              className="im-mood-custom__input"
              value={customMood}
              maxLength={60}
              autoComplete="off"
              placeholder="e.g. Bittersweet nostalgia, late-night haze…"
              onChange={(e) => onCustomMoodChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && isMoodValid) {
                  e.preventDefault();
                  handleContinueClick();
                }
              }}
            />
          </div>

          <div className="im-mood__actions">
            <button
              type="button"
              className="im-continue-btn"
              disabled={!isMoodValid}
              onClick={handleContinueClick}
            >
              Continue
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export default MoodSelector;
