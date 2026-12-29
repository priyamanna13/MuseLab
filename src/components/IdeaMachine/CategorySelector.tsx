import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent
} from 'react';
import type { CategoryOption, ProjectCategory } from '../../types/ideaMachine';
import './CategorySelector.css';

export interface CategorySelectorProps {
  categories: CategoryOption[];
  selectedCategory: ProjectCategory | null;
  isActive: boolean;
  onSelect: (category: ProjectCategory) => void;
  onRequestChange: () => void;
}

interface FlipSnapshot {
  rect: DOMRect;
  tiltX: string;
  tiltY: string;
}

interface TiltCardProps {
  category: CategoryOption;
  isSelected: boolean;
  isCoarsePointer: boolean;
  cardRef?: React.RefObject<HTMLButtonElement | null>;
  onSelect: (category: ProjectCategory, el: HTMLButtonElement | null) => void;
}

function CategoryCard({
  category,
  isSelected,
  isCoarsePointer,
  cardRef,
  onSelect
}: TiltCardProps) {
  const localRef = useRef<HTMLButtonElement>(null);
  const resolvedRef = cardRef ?? localRef;

  const handlePointerMove = useCallback(
    (e: PointerEvent<HTMLButtonElement>) => {
      if (isCoarsePointer) return;
      const el = resolvedRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;

      const rotateY = (px - 0.5) * (isSelected ? 4 : 9);
      const rotateX = (0.5 - py) * (isSelected ? 4 : 9);

      el.style.setProperty('--spot-x', `${(px * 100).toFixed(2)}%`);
      el.style.setProperty('--spot-y', `${(py * 100).toFixed(2)}%`);
      el.style.setProperty('--tilt-x', `${rotateX.toFixed(2)}deg`);
      el.style.setProperty('--tilt-y', `${rotateY.toFixed(2)}deg`);
      el.style.setProperty('--spot-opacity', '1');
    },
    [isCoarsePointer, isSelected, resolvedRef]
  );

  const handlePointerLeave = useCallback(() => {
    const el = resolvedRef.current;
    if (!el) return;
    el.style.setProperty('--tilt-x', '0deg');
    el.style.setProperty('--tilt-y', '0deg');
    el.style.setProperty('--spot-opacity', '0');
  }, [resolvedRef]);

  return (
    <button
      ref={resolvedRef}
      type="button"
      className={`im-cat-card${isSelected ? ' is-selected' : ''}`}
      aria-pressed={isSelected}
      onClick={() => onSelect(category.id, resolvedRef.current)}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      <div className="im-cat-card__inner">
        <img
          src={category.image}
          alt={category.alt}
          className="im-cat-card__img"
          draggable={false}
        />
        <div className="im-cat-card__scrim" aria-hidden="true" />
        <div className="im-cat-card__spotlight" aria-hidden="true" />
        <div className="im-cat-card__glare" aria-hidden="true" />

        <div className="im-cat-card__content">
          <span className="im-cat-card__label">{category.label}</span>
          <span className="im-cat-card__subtitle">{category.subtitle}</span>
        </div>

        <span className="im-cat-card__border" aria-hidden="true" />
      </div>
    </button>
  );
}

export function CategorySelector({
  categories,
  selectedCategory,
  isActive,
  onSelect,
  onRequestChange
}: CategorySelectorProps) {
  const [isCoarsePointer, setIsCoarsePointer] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(pointer: coarse)').matches
      : false
  );

  // FLIP snapshot captured from the clicked card right before React collapses the grid
  const flipSnapshotRef = useRef<FlipSnapshot | null>(null);
  const settledCardRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(pointer: coarse)');
    const onChange = (e: MediaQueryListEvent) => setIsCoarsePointer(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const handleCardSelect = useCallback(
    (categoryId: ProjectCategory, el: HTMLButtonElement | null) => {
      if (el) {
        const computed = window.getComputedStyle(el);
        flipSnapshotRef.current = {
          rect: el.getBoundingClientRect(),
          tiltX: computed.getPropertyValue('--tilt-x').trim() || '0deg',
          tiltY: computed.getPropertyValue('--tilt-y').trim() || '0deg'
        };
      }
      onSelect(categoryId);
    },
    [onSelect]
  );

  useLayoutEffect(() => {
    if (isActive || !selectedCategory) return;
    const snapshot = flipSnapshotRef.current;
    const target = settledCardRef.current;
    if (!snapshot || !target) return;

    flipSnapshotRef.current = null;

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced || typeof target.animate !== 'function') return;

    const finalRect = target.getBoundingClientRect();
    if (finalRect.width === 0 || finalRect.height === 0) return;

    const dx = snapshot.rect.left - finalRect.left;
    const dy = snapshot.rect.top - finalRect.top;
    const sx = snapshot.rect.width / finalRect.width;
    const sy = snapshot.rect.height / finalRect.height;

    target.style.transformOrigin = 'top left';
    target.style.zIndex = '20';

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
        duration: 540,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'none'
      }
    );

    const inner = target.querySelector<HTMLElement>('.im-cat-card__inner');
    if (inner) {
      inner.animate(
        [
          {
            transform: `rotateX(${snapshot.tiltX}) rotateY(${snapshot.tiltY})`,
            boxShadow: '0 32px 80px rgba(0, 0, 0, 0.8)'
          },
          {
            transform: 'rotateX(0deg) rotateY(0deg)',
            boxShadow: '0 14px 34px rgba(0, 0, 0, 0.5)'
          }
        ],
        {
          duration: 540,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'none'
        }
      );
    }

    anim.onfinish = () => {
      target.style.transformOrigin = '';
      target.style.zIndex = '';
    };
  }, [isActive, selectedCategory]);

  const activeCategory = categories.find((c) => c.id === selectedCategory) ?? null;

  if (!isActive && activeCategory) {
    return (
      <div className="im-cat is-settled">
        <CategoryCard
          category={activeCategory}
          isSelected
          isCoarsePointer={isCoarsePointer}
          cardRef={settledCardRef}
          onSelect={() => onRequestChange()}
        />
      </div>
    );
  }

  return (
    <div className="im-cat">
      <div className="im-cat__stage" role="group" aria-label="Project format">
        {categories.map((cat) => (
          <CategoryCard
            key={cat.id}
            category={cat}
            isSelected={selectedCategory === cat.id}
            isCoarsePointer={isCoarsePointer}
            onSelect={handleCardSelect}
          />
        ))}
      </div>
    </div>
  );
}

export default CategorySelector;
