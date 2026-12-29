import { useCallback, useLayoutEffect, useRef, type KeyboardEvent } from 'react';
import './JellyRadioGroup.css';

export interface JellyOption {
  id: string;
  label: string;
}

export interface JellyRadioGroupProps {
  ariaLabel: string;
  options: JellyOption[];
  value?: string | null;
  onChange?: (id: string) => void;
  multiple?: boolean;
  values?: string[];
  onToggle?: (id: string) => void;
  /** When true, unselected pills smoothly fade and collapse while selected pills remain visible */
  collapsed?: boolean;
}

/**
 * Spring-based chip selector inspired by React Bits Jelly Radio,
 * adapted strictly to MuseLab's monochrome warm-ivory and obsidian system.
 * Smoothly animates container height when collapsing/expanding between
 * multi-row pills and compact selected pills (zero layout jump).
 */
export function JellyRadioGroup({
  ariaLabel,
  options,
  value = null,
  onChange,
  multiple = false,
  values = [],
  onToggle,
  collapsed = false
}: JellyRadioGroupProps) {
  const groupRef = useRef<HTMLDivElement>(null);
  const prevCollapsedRef = useRef<boolean>(collapsed);

  useLayoutEffect(() => {
    const el = groupRef.current;
    if (!el || prevCollapsedRef.current === collapsed) return;
    prevCollapsedRef.current = collapsed;

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced || typeof el.animate !== 'function') return;

    // Measure current height before collapse finishes and smoothly animate to single-row height
    const fromHeight = el.getBoundingClientRect().height;
    if (fromHeight <= 0) return;

    const toHeight = collapsed ? Math.min(fromHeight, 44) : el.scrollHeight;
    if (Math.abs(fromHeight - toHeight) < 2) return;

    el.animate(
      [{ height: `${fromHeight}px` }, { height: `${toHeight}px` }],
      {
        duration: 380,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
      }
    );
  }, [collapsed]);

  const handleActivate = useCallback(
    (id: string) => {
      if (multiple) {
        onToggle?.(id);
      } else {
        onChange?.(id);
      }
    },
    [multiple, onChange, onToggle]
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
      if (!multiple && !collapsed) {
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
          event.preventDefault();
          const next = options[(index + 1) % options.length];
          onChange?.(next.id);
        } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
          event.preventDefault();
          const prev = options[(index - 1 + options.length) % options.length];
          onChange?.(prev.id);
        }
      }
    },
    [multiple, collapsed, options, onChange]
  );

  return (
    <div
      ref={groupRef}
      className={`im-jelly${collapsed ? ' is-collapsed' : ''}`}
      role={multiple ? 'group' : 'radiogroup'}
      aria-label={ariaLabel}
    >
      {options.map((option, index) => {
        const isSelected = multiple
          ? values.includes(option.id)
          : value === option.id;
        const isCollapsing = collapsed && !isSelected;

        return (
          <button
            key={option.id}
            type="button"
            role={multiple ? undefined : 'radio'}
            aria-checked={multiple ? undefined : isSelected}
            aria-pressed={multiple ? isSelected : undefined}
            aria-hidden={isCollapsing || undefined}
            tabIndex={isCollapsing ? -1 : 0}
            className={`im-jelly__chip${isSelected ? ' is-selected' : ''}${
              isCollapsing ? ' is-collapsing' : ''
            }`}
            style={
              isCollapsing
                ? ({
                    transitionDelay: `${Math.min(index * 10, 80)}ms`
                  } as React.CSSProperties)
                : undefined
            }
            onClick={() => handleActivate(option.id)}
            onKeyDown={(e) => handleKeyDown(e, index)}
          >
            <span className="im-jelly__label">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export default JellyRadioGroup;
