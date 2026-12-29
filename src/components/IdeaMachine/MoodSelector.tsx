import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent
} from 'react';
import type { MoodOption } from '../../types/ideaMachine';
import './MoodSelector.css';

export interface MoodSelectorProps {
  moods: MoodOption[];
  selectedMood: string | null;
  isActive: boolean;
  onSelect: (moodId: string) => void;
  onContinue: () => void;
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

  const handlePointerMove = useCallback(
    (e: PointerEvent<HTMLButtonElement>) => {
      if (isCoarsePointer || isDimmed) return;
      const el = tileRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const px = ((e.clientX - rect.left) / rect.width) * 100;
      const py = ((e.clientY - rect.top) / rect.height) * 100;
      el.style.setProperty('--mx', `${px.toFixed(1)}%`);
      el.style.setProperty('--my', `${py.toFixed(1)}%`);
      el.style.setProperty('--mo', '1');
    },
    [isCoarsePointer, isDimmed]
  );

  const handlePointerLeave = useCallback(() => {
    const el = tileRef.current;
    if (!el) return;
    el.style.setProperty('--mo', '0');
  }, []);

  return (
    <button
      ref={tileRef}
      type="button"
      className={`im-mood-tile${isSelected ? ' is-selected' : ''}${
        isDimmed ? ' is-collapsing' : ''
      }`}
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

const COMPACT_MOOD_HEIGHT = 176;

/**
 * Single continuous layout-aware Mood selector:
 * Measures the live Chroma Grid height, animates it smoothly to the exact
 * settled banner height (176px) while unselected tiles stagger-fade out,
 * and glides the selected tile into place via FLIP for a seamless transformation.
 */
export function MoodSelector({
  moods,
  selectedMood,
  isActive,
  onSelect,
  onContinue,
  onRequestChange
}: MoodSelectorProps) {
  const [isCoarsePointer, setIsCoarsePointer] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(pointer: coarse)').matches
      : false
  );
  const [phase, setPhase] = useState<'grid' | 'collapsing' | 'collapsed'>(() =>
    selectedMood === null ? 'grid' : 'collapsed'
  );

  const clipRef = useRef<HTMLDivElement>(null);
  const flipRectRef = useRef<DOMRect | null>(null);
  const settledRef = useRef<HTMLButtonElement | null>(null);
  const transitionTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(pointer: coarse)');
    const onChange = (e: MediaQueryListEvent) => setIsCoarsePointer(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current) {
        window.clearTimeout(transitionTimerRef.current);
      }
    };
  }, []);

  const runFlipIntoSettled = useCallback(() => {
    const fromRect = flipRectRef.current;
    const target = settledRef.current;
    if (!fromRect || !target) return;
    flipRectRef.current = null;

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
        duration: 420,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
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
      onSelect(moodId);

      const reduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      if (transitionTimerRef.current) {
        window.clearTimeout(transitionTimerRef.current);
      }

      if (reduced) {
        setPhase('collapsed');
        return;
      }

      // Animate container height from exact measured height -> exact settled banner height
      const clip = clipRef.current;
      if (clip && typeof clip.animate === 'function') {
        const fromH = clip.getBoundingClientRect().height;
        clip.animate(
          [{ height: `${fromH}px` }, { height: `${COMPACT_MOOD_HEIGHT}px` }],
          {
            duration: 400,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'forwards'
          }
        );
      }

      setPhase('collapsing');
      transitionTimerRef.current = window.setTimeout(() => {
        setPhase('collapsed');
      }, 400);
    },
    [onSelect]
  );

  const handleExpandOptions = useCallback(() => {
    if (transitionTimerRef.current) {
      window.clearTimeout(transitionTimerRef.current);
    }
    setPhase('grid');
  }, []);

  const handleContinueClick = useCallback(() => {
    if (settledRef.current) {
      flipRectRef.current = settledRef.current.getBoundingClientRect();
    }
    onContinue();
  }, [onContinue]);

  const activeMood = moods.find((m) => m.id === selectedMood) ?? null;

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
      <div className="im-mood__confirm">
        <button
          ref={settledRef}
          type="button"
          className="im-mood__settled im-mood__settled--confirm"
          style={{ '--mood-tint': activeMood.accentTint } as React.CSSProperties}
          onClick={handleExpandOptions}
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

        <div className="im-mood__actions">
          <button
            type="button"
            className="im-continue-btn"
            onClick={handleContinueClick}
          >
            Continue
          </button>
          <button
            type="button"
            className="im-text-action"
            onClick={handleExpandOptions}
          >
            Change mood
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`im-mood__wrapper is-phase-${phase}`}>
      <div ref={clipRef} className="im-mood__grid-clip">
        <div className="im-mood__grid" role="group" aria-label="Project mood">
          {moods.map((mood, idx) => {
            const isSelected = selectedMood === mood.id;
            const isDimmed = phase === 'collapsing' && !isSelected;
            return (
              <MoodTile
                key={mood.id}
                mood={mood}
                index={idx}
                isSelected={isSelected}
                isDimmed={isDimmed}
                isCoarsePointer={isCoarsePointer}
                onSelect={handleTileSelect}
              />
            );
          })}
        </div>
      </div>

      <div className="im-mood__actions is-hidden-during-collapse">
        <button
          type="button"
          className="im-continue-btn"
          disabled={selectedMood === null}
          onClick={handleContinueClick}
        >
          Continue
        </button>
      </div>
    </div>
  );
}

export default MoodSelector;
