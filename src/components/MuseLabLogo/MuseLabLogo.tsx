import type { CSSProperties } from 'react';
import logoAsset from '../../assets/muselab-logo.png';
import './MuseLabLogo.css';

export interface MuseLabLogoProps {
  /** Optional class name for layout or animation hooks */
  className?: string;
  /** Optional inline styles */
  style?: CSSProperties;
}

/**
 * MuseLab brand lockup rendered from the original logo asset,
 * preserving its exact proportions and aspect ratio.
 */
export function MuseLabLogo({ className = '', style }: MuseLabLogoProps) {
  return (
    <div
      className={`muselab-logo${className ? ` ${className}` : ''}`}
      style={style}
    >
      <img
        className="muselab-logo__img"
        src={logoAsset}
        alt="MuseLab"
        width={723}
        height={210}
        draggable={false}
        decoding="async"
      />
    </div>
  );
}

export default MuseLabLogo;
