import { useRef, useState } from 'react';
import type { CoverVariation } from '../../types/studio';
import './ArtworkSpotlightCard.css';

export interface ArtworkSpotlightCardProps {
  item: CoverVariation;
  index: number;
  selected: boolean;
  onSelect: (id: string) => void;
}

const MAX_TILT_DEG = 6.5;

export function ArtworkSpotlightCard({
  item,
  index,
  selected,
  onSelect
}: ArtworkSpotlightCardProps) {
  const cardRef = useRef<HTMLButtonElement>(null);
  const [tilt, setTilt] = useState<{ rx: number; ry: number; active: boolean }>({
    rx: 0,
    ry: 0,
    active: false
  });
  const [spot, setSpot] = useState<{ x: number; y: number }>({ x: 50, y: 50 });

  const aspectClass =
    item.aspect === '16:9'
      ? 'is-wide'
      : item.aspect === '2:3'
        ? 'is-poster'
        : 'is-square';

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType !== 'mouse' || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const px = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1);
    const py = Math.min(Math.max((e.clientY - rect.top) / rect.height, 0), 1);

    const ry = (px - 0.5) * 2 * MAX_TILT_DEG;
    const rx = (0.5 - py) * 2 * MAX_TILT_DEG;

    setTilt({ rx, ry, active: true });
    setSpot({ x: px * 100, y: py * 100 });
  };

  const handlePointerLeave = () => {
    setTilt({ rx: 0, ry: 0, active: false });
  };

  const style = {
    '--spot-x': `${spot.x}%`,
    '--spot-y': `${spot.y}%`,
    '--rx': `${tilt.rx.toFixed(2)}deg`,
    '--ry': `${tilt.ry.toFixed(2)}deg`
  } as React.CSSProperties;

  return (
    <button
      ref={cardRef}
      type="button"
      className={`art-tile ${aspectClass}${tilt.active ? ' is-hovered' : ''}${
        selected ? ' is-selected' : ''
      }`}
      style={style}
      aria-pressed={selected}
      onClick={() => onSelect(item.id)}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      <span className="art-tile__surface">
        {item.imageUrl ? (
          <img
            src={item.imageUrl}
            alt={item.label}
            className="art-tile__img"
            draggable={false}
          />
        ) : (
          <span className="art-tile__placeholder">
            <span className="art-tile__index">0{index + 1}</span>
            <span className="art-tile__label">{item.label}</span>
            <span className="art-tile__meta">
              {item.aspect} · Placeholder
            </span>
          </span>
        )}

        {/* Cursor-following soft spotlight */}
        <span className="art-tile__spotlight" aria-hidden="true" />

        {/* Subtle inner hairline border */}
        <span className="art-tile__rim" aria-hidden="true" />

        {/* Persistent tasteful selection indicator */}
        <span className="art-tile__status" aria-hidden="true">
          {selected ? 'Selected' : 'Select'}
        </span>
      </span>
    </button>
  );
}

export default ArtworkSpotlightCard;
