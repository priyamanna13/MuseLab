import { useEffect, useState } from 'react';
import MagicRings from '../MagicRings/MagicRings';
import MuseLabLogo from '../MuseLabLogo/MuseLabLogo';
import './OpeningLoader.css';

export interface OpeningLoaderProps {
  /** Called once the exit transition finishes and the loader can unmount */
  onComplete?: () => void;
  /** Total duration in milliseconds before the loader finishes (default: 4050ms) */
  durationMs?: number;
}

type LoaderPhase = 'black' | 'rings' | 'logo' | 'exiting';

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mediaQuery.matches);
    mediaQuery.addEventListener('change', onChange);
    return () => mediaQuery.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

function useIsCompactViewport(): boolean {
  const [compact, setCompact] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    const onResize = () => setCompact(window.innerWidth < 640);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return compact;
}

/**
 * Full-screen cinematic opening loader for MuseLab.
 * Sequence (~4s):
 *  1. Near-black screen (#080808)
 *  2. MagicRings gradually becomes visible
 *  3. MuseLab logo emerges from the center (#F4EFE6)
 *  4. Rings continue moving subtly behind the logo
 *  5. Smooth crossfade into the destination screen
 */
export function OpeningLoader({
  onComplete,
  durationMs = 4050
}: OpeningLoaderProps) {
  const reducedMotion = usePrefersReducedMotion();
  const isCompact = useIsCompactViewport();
  const [phase, setPhase] = useState<LoaderPhase>(
    reducedMotion ? 'logo' : 'black'
  );

  useEffect(() => {
    if (reducedMotion) {
      const exitTimer = window.setTimeout(() => setPhase('exiting'), 1000);
      const doneTimer = window.setTimeout(() => onComplete?.(), 1350);
      return () => {
        window.clearTimeout(exitTimer);
        window.clearTimeout(doneTimer);
      };
    }

    const scale = durationMs / 4050;
    const ringsAt = Math.round(220 * scale);
    const logoAt = Math.round(980 * scale);
    const exitAt = Math.round(3100 * scale);

    const t1 = window.setTimeout(() => setPhase('rings'), ringsAt);
    const t2 = window.setTimeout(() => setPhase('logo'), logoAt);
    const t3 = window.setTimeout(() => setPhase('exiting'), exitAt);
    const t4 = window.setTimeout(() => onComplete?.(), durationMs);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, [durationMs, onComplete, reducedMotion]);

  const showRings =
    reducedMotion || phase === 'rings' || phase === 'logo' || phase === 'exiting';
  const showLogo = reducedMotion || phase === 'logo' || phase === 'exiting';
  const isExiting = phase === 'exiting';

  return (
    <div
      className={[
        'opening-loader',
        showRings ? 'opening-loader--rings-visible' : '',
        showLogo ? 'opening-loader--logo-visible' : '',
        isExiting ? 'opening-loader--exiting' : '',
        reducedMotion ? 'opening-loader--reduced' : ''
      ]
        .filter(Boolean)
        .join(' ')}
      role="status"
      aria-label="Loading MuseLab"
      aria-live="polite"
    >
      <div className="opening-loader__rings" aria-hidden="true">
        <MagicRings
          color="#E8E3D9"
          colorTwo="#777777"
          ringCount={6}
          motion="pulse"
          speed={0.62}
          lineThickness={isCompact ? 1.2 : 1.55}
          glow={isCompact ? 0.36 : 0.46}
          baseRadius={isCompact ? 0.28 : 0.33}
          radiusStep={isCompact ? 0.032 : 0.095}
          expansion={isCompact ? 0.022 : 0.075}
          taper={1.55}
          dispersion={0}
          grain={0.03}
          opacity={0.85}
          followMouse={false}
          hoverScale={1}
          hoverIntensity={0}
          clickBurst={false}
          intro={!reducedMotion}
          theme="dark"
        />
      </div>

      <div className="opening-loader__vignette" aria-hidden="true" />

      <div className="opening-loader__center">
        <MuseLabLogo className="opening-loader__logo" />
      </div>
    </div>
  );
}

export default OpeningLoader;
