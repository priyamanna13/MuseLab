import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import coverArtwork from '../assets/midnight-reverie-cover.webp';
import logoAsset from '../assets/muselab-logo.png';
import GiantCdScene, { type CdSceneState } from '../components/GiantCdScene/GiantCdScene';
import GlobalNav from '../components/GlobalNav/GlobalNav';
import { SAMPLE_SONG, WAVEFORM_BARS } from '../data/sampleSong';
import './LandingPage.css';

gsap.registerPlugin(ScrollTrigger);

export interface LandingPageProps {
  onStartCreating: () => void;
  onNavigateStudioWorkspace?: () => void;
  onNavigateSavedProjects?: () => void;
  onNavigateProfile?: () => void;
  onStartNewProject?: () => void;
}

interface TimelineMeta {
  id: string;
  label: string;
  num: string;
  scrollPos: number;
}

const TIMELINE_STOPS: TimelineMeta[] = [
  { id: 'opening', label: 'Disc', num: '—', scrollPos: 0 },
  { id: 'record', label: 'Record', num: '00', scrollPos: 0.18 },
  { id: 'upload', label: 'Upload', num: '01', scrollPos: 0.36 },
  { id: 'titles', label: 'Title Ideas', num: '02', scrollPos: 0.53 },
  { id: 'description', label: 'Description', num: '03', scrollPos: 0.68 },
  { id: 'hashtags', label: 'Hashtags', num: '04', scrollPos: 0.79 },
  { id: 'reveal', label: 'Release', num: '05', scrollPos: 0.90 },
  { id: 'cta', label: 'Create', num: '06', scrollPos: 1 }
];

const CD_FOV_DEG = 36;
const CD_HALF_TAN = Math.tan(((CD_FOV_DEG / 2) * Math.PI) / 180);
// Outer disc radius (~1.003 + chamfer) plus horizontal breathing room on portrait viewports.
const CD_RADIUS_FRAMED = 1.15;

function computeFramedCameraZ(baseZ: number, aspect: number): number {
  // Preserve exact approved desktop / landscape framing untouched.
  if (aspect >= 0.9) return baseZ;
  // On portrait mobile viewports, fit the full circular disc cleanly inside
  // the horizontal frustum without clipping either edge.
  const minFitZ = CD_RADIUS_FRAMED / (CD_HALF_TAN * Math.max(0.32, aspect));
  return Math.max(baseZ * 1.24, minFitZ);
}

function computeScrollCameraZ(baseZ: number, aspect: number): number {
  // Preserve exact approved desktop / landscape framing untouched.
  if (aspect >= 0.9) return baseZ;
  // On portrait mobile viewports, zoom close enough for the intended
  // cropped partial-vinyl arc composition during scroll stages 00–04.
  return aspect < 0.68 ? baseZ * 1.48 : baseZ * 1.24;
}

function getInitialCameraZ(baseZ: number): number {
  if (typeof window === 'undefined') return baseZ;
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  return computeFramedCameraZ(baseZ, aspect);
}

/**
 * Giant 3D CD Scroll-Driven Landing Page for MuseLab.
 * The entire viewport revolves around one enormous physical 3D CD
 * whose concentric grooves, central MuseLab label, and rotating sectors
 * unfold the journey of "Midnight Reverie" by Elara.
 */
export function LandingPage({
  onStartCreating,
  onNavigateStudioWorkspace,
  onNavigateSavedProjects,
  onNavigateProfile,
  onStartNewProject
}: LandingPageProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  // Refs for editorial overlay sections controlled directly by GSAP
  const openingRef = useRef<HTMLDivElement>(null);
  const stage01Ref = useRef<HTMLElement>(null);
  const stage02Ref = useRef<HTMLElement>(null);
  const stage03Ref = useRef<HTMLElement>(null);
  const stage04Ref = useRef<HTMLElement>(null);
  const stage05Ref = useRef<HTMLElement>(null);
  const revealRef = useRef<HTMLElement>(null);
  const ctaRef = useRef<HTMLElement>(null);
  const ambientRef = useRef<HTMLDivElement>(null);

  // Shared live state read by Three.js animation loop every frame
  const cdStateRef = useRef<CdSceneState>({
    cameraX: 0,
    cameraY: 0,
    cameraZ: getInitialCameraZ(4.05),
    lookAtX: 0,
    lookAtY: 0,
    discX: 0,
    discY: 0,
    discZ: 0,
    discRotX: -0.18,
    discRotY: 0.08,
    discRotZ: 0,
    artworkMix: 0,
    activeAngle: Math.PI / 2,
    sectorGlow: 0
  });

  const [activeStop, setActiveStop] = useState(0);
  const [uploadPct, setUploadPct] = useState(0);
  const [selectedTitleId, setSelectedTitleId] = useState(
    SAMPLE_SONG.youtubeTitles[0].id
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [viewportKey, setViewportKey] = useState(() =>
    typeof window !== 'undefined'
      ? `${Math.round(window.innerWidth / 20)}x${Math.round(window.innerHeight / 40)}`
      : 'desktop'
  );
  const scrollTriggerRef = useRef<ScrollTrigger | null>(null);

  useEffect(() => {
    let rafId = 0;
    const onViewportResize = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const next = `${Math.round(window.innerWidth / 20)}x${Math.round(window.innerHeight / 40)}`;
        setViewportKey((prev) => (prev === next ? prev : next));
      });
    };
    window.addEventListener('resize', onViewportResize, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onViewportResize);
    };
  }, []);

  const handleCopy = useCallback(async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  }, []);

  const jumpToProgress = useCallback((p: number) => {
    const st = scrollTriggerRef.current;
    if (!st) return;
    const y = st.start + (st.end - st.start) * p;
    window.scrollTo({ top: y, behavior: 'smooth' });
  }, []);

  // Keep off-stage overlays out of keyboard tab order and screen-reader navigation.
  useEffect(() => {
    const stageRefs: Array<{ stop: number; el: HTMLElement | null }> = [
      { stop: 1, el: stage01Ref.current },
      { stop: 2, el: stage02Ref.current },
      { stop: 3, el: stage03Ref.current },
      { stop: 4, el: stage04Ref.current },
      { stop: 5, el: stage05Ref.current },
      { stop: 6, el: revealRef.current },
      { stop: 7, el: ctaRef.current }
    ];
    for (const { stop, el } of stageRefs) {
      if (!el) continue;
      const isOffStage = activeStop !== stop;
      el.inert = isOffStage;
    }
  }, [activeStop]);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const stage = stageRef.current;
    if (!wrapper || !stage) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const s = cdStateRef.current;
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const zFramed = (z: number) => computeFramedCameraZ(z, aspect);
    const zScroll = (z: number) => computeScrollCameraZ(z, aspect);
    const isPortrait = aspect < 0.85;

    // Reset opening pose immediately
    Object.assign(s, {
      cameraX: 0,
      cameraY: 0,
      cameraZ: zFramed(4.05),
      lookAtX: 0,
      lookAtY: 0,
      discX: 0,
      discY: 0.08,
      discZ: 0,
      discRotX: reducedMotion ? 0 : -0.18,
      discRotY: reducedMotion ? 0 : 0.08,
      discRotZ: 0,
      artworkMix: 0,
      activeAngle: Math.PI / 2,
      sectorGlow: 0
    });

    const ctx = gsap.context(() => {
      const panels = [
        stage01Ref.current,
        stage02Ref.current,
        stage03Ref.current,
        stage04Ref.current,
        stage05Ref.current,
        revealRef.current,
        ctaRef.current
      ];
      gsap.set(panels, { opacity: 0, y: reducedMotion ? 0 : 28, pointerEvents: 'none' });
      gsap.set(openingRef.current, { opacity: 1, y: 0, pointerEvents: 'auto' });
      gsap.set(ambientRef.current, { opacity: 0 });

      const tl = gsap.timeline({
        defaults: { ease: 'power2.inOut' },
        scrollTrigger: {
          trigger: wrapper,
          start: 'top top',
          end: '+=760%',
          pin: stage,
          scrub: reducedMotion ? true : 1.35,
          anticipatePin: 1,
          onUpdate: (self) => {
            const p = self.progress;
            // Upload progress line sync (Stage 01 — UPLOAD window: ~0.24 -> 0.40)
            const up = Math.max(0, Math.min(1, (p - 0.24) / 0.16));
            setUploadPct(Math.round(up * 100));

            // Active timeline dot
            let closest = 0;
            let bestDist = Infinity;
            TIMELINE_STOPS.forEach((stop, idx) => {
              const d = Math.abs(p - stop.scrollPos);
              if (d < bestDist) {
                bestDist = d;
                closest = idx;
              }
            });
            setActiveStop(closest);
          }
        }
      });

      scrollTriggerRef.current = tl.scrollTrigger ?? null;

      // Normalize total timeline duration to 10.0 units for clear choreography:
      //  0.0 - 1.0 : Opening hold -> fade out into Stage 01
      //  1.0 - 2.6 : STAGE 01 — RECORD (zoom INTO giant CD, upper-left arc fills frame)
      //  2.6 - 4.2 : STAGE 02 — UPLOAD (disc rotates ~72°, waveform across grooves)
      //  4.2 - 5.7 : STAGE 03 — YOUTUBE TITLES (cover art + 3 titles along gleaming curve)
      //  5.7 - 7.0 : STAGE 04 — DESCRIPTION (editorial copy over sweeping disc)
      //  7.0 - 8.1 : STAGE 05 — HASHTAGS (final sector arc)
      //  8.1 - 9.2 : FINAL ALBUM COVER REVEAL (zoom back out, full Midnight Reverie CD!)
      //  9.2 - 10.0: FINAL CTA ("Your song. Release-ready." + START CREATING -> /studio)

      // Exact mathematical angles matching the etched sectors in cdTextures.ts:
      // Each stage sits at θ_local = +54°, +126°, +198°, +270°, +342°.
      // Rotating discRotZ monotonically CLOCKWISE brings each exact stage
      // straight to 3 o'clock (θ_world = 0°), pointing directly at its panel.
      const deg = (d: number) => (d * Math.PI) / 180;

      // ── OPENING → STAGE 01 (RECORD: θ_local = +54° → discRotZ = -54°) ────
      tl.to(
        openingRef.current,
        { opacity: 0, y: reducedMotion ? 0 : -24, pointerEvents: 'none', duration: 0.65 },
        0.25
      );
      tl.to(
        s,
        {
          cameraX: isPortrait ? 0.0 : 0.24,
          cameraY: isPortrait ? 0.1 : 0.06,
          cameraZ: zScroll(isPortrait ? 2.22 : 2.18),
          discX: isPortrait ? -0.16 : -0.68,
          discY: isPortrait ? 0.68 : -0.02,
          discRotX: reducedMotion ? 0 : -0.16,
          discRotY: reducedMotion ? 0 : 0.24,
          discRotZ: reducedMotion ? 0 : deg(-54),
          activeAngle: deg(54),
          sectorGlow: 1,
          duration: 1.4
        },
        0.35
      );
      tl.fromTo(
        stage01Ref.current,
        { opacity: 0, y: reducedMotion ? 0 : 28, pointerEvents: 'none' },
        { opacity: 1, y: 0, pointerEvents: 'auto', duration: 0.5 },
        1.15
      );
      tl.to(
        stage01Ref.current,
        { opacity: 0, y: reducedMotion ? 0 : -24, pointerEvents: 'none', duration: 0.4 },
        2.15
      );

      // ── STAGE 02 (UPLOAD: θ_local = +126° → discRotZ = -126°) ────────────
      // Subtle top-down tilt crest mid-transition reveals upper rim thickness
      tl.to(
        s,
        {
          discRotX: reducedMotion ? 0 : -0.38,
          duration: 0.65,
          ease: 'sine.inOut'
        },
        2.15
      );
      tl.to(
        s,
        {
          cameraX: isPortrait ? 0.0 : 0.22,
          cameraY: isPortrait ? 0.08 : 0.04,
          cameraZ: zScroll(isPortrait ? 2.16 : 2.08),
          discX: isPortrait ? -0.16 : -0.66,
          discY: isPortrait ? 0.68 : -0.04,
          discRotY: reducedMotion ? 0 : 0.2,
          discRotZ: reducedMotion ? 0 : deg(-126),
          activeAngle: deg(126),
          sectorGlow: 1,
          duration: 1.5,
          ease: 'none'
        },
        2.15
      );
      tl.to(
        s,
        {
          discRotX: reducedMotion ? 0 : -0.1,
          duration: 0.85,
          ease: 'sine.inOut'
        },
        2.8
      );
      tl.fromTo(
        stage02Ref.current,
        { opacity: 0, y: reducedMotion ? 0 : 28, pointerEvents: 'none' },
        { opacity: 1, y: 0, pointerEvents: 'auto', duration: 0.5 },
        2.75
      );
      tl.to(
        stage02Ref.current,
        { opacity: 0, y: reducedMotion ? 0 : -24, pointerEvents: 'none', duration: 0.4 },
        3.85
      );

      // ── STAGE 03 (TITLE IDEAS: θ_local = +198° → discRotZ = -198°) ───────
      tl.to(
        s,
        {
          cameraX: isPortrait ? 0.0 : 0.26,
          cameraY: isPortrait ? -0.02 : -0.04,
          cameraZ: zScroll(isPortrait ? 2.26 : 2.22),
          discX: isPortrait ? -0.16 : -0.74,
          discY: isPortrait ? 0.72 : 0.02,
          discRotX: reducedMotion ? 0 : 0.08,
          discRotY: reducedMotion ? 0 : 0.26,
          discRotZ: reducedMotion ? 0 : deg(-198),
          activeAngle: deg(198),
          sectorGlow: 1,
          duration: 1.45,
          ease: 'none'
        },
        3.9
      );
      tl.to(ambientRef.current, { opacity: 0.34, duration: 0.9 }, 4.15);
      tl.fromTo(
        stage03Ref.current,
        { opacity: 0, y: reducedMotion ? 0 : 28, pointerEvents: 'none' },
        { opacity: 1, y: 0, pointerEvents: 'auto', duration: 0.5 },
        4.45
      );
      tl.to(
        stage03Ref.current,
        { opacity: 0, y: reducedMotion ? 0 : -24, pointerEvents: 'none', duration: 0.4 },
        5.55
      );

      // ── STAGE 04 (DESCRIPTION: θ_local = +270° → discRotZ = -270°) ───────
      // Deliberate bottom-up tilt crest reveals lower bevel thickness & sheen
      tl.to(
        s,
        {
          discRotX: reducedMotion ? 0 : 0.34,
          duration: 0.6,
          ease: 'sine.inOut'
        },
        5.55
      );
      tl.to(
        s,
        {
          cameraX: isPortrait ? 0.0 : 0.22,
          cameraY: isPortrait ? 0.04 : -0.04,
          cameraZ: zScroll(isPortrait ? 2.2 : 2.12),
          discX: isPortrait ? -0.16 : -0.68,
          discY: isPortrait ? 0.68 : 0.02,
          discRotY: reducedMotion ? 0 : 0.18,
          discRotZ: reducedMotion ? 0 : deg(-270),
          activeAngle: deg(270),
          sectorGlow: 1,
          duration: 1.35,
          ease: 'none'
        },
        5.55
      );
      tl.to(
        s,
        {
          discRotX: reducedMotion ? 0 : 0.08,
          duration: 0.75,
          ease: 'sine.inOut'
        },
        6.15
      );
      tl.fromTo(
        stage04Ref.current,
        { opacity: 0, y: reducedMotion ? 0 : 28, pointerEvents: 'none' },
        { opacity: 1, y: 0, pointerEvents: 'auto', duration: 0.48 },
        6.05
      );
      tl.to(
        stage04Ref.current,
        { opacity: 0, y: reducedMotion ? 0 : -24, pointerEvents: 'none', duration: 0.38 },
        6.9
      );

      // ── STAGE 05 (HASHTAGS: θ_local = +342° → discRotZ = -342°) ──────────
      tl.to(
        s,
        {
          cameraX: isPortrait ? 0.0 : 0.24,
          cameraY: isPortrait ? 0.06 : 0.04,
          cameraZ: zScroll(isPortrait ? 2.22 : 2.16),
          discX: isPortrait ? -0.16 : -0.66,
          discY: isPortrait ? 0.68 : -0.02,
          discRotX: reducedMotion ? 0 : -0.2,
          discRotY: reducedMotion ? 0 : 0.22,
          discRotZ: reducedMotion ? 0 : deg(-342),
          activeAngle: deg(342),
          sectorGlow: 1,
          duration: 1.15,
          ease: 'none'
        },
        6.95
      );
      tl.fromTo(
        stage05Ref.current,
        { opacity: 0, y: reducedMotion ? 0 : 28, pointerEvents: 'none' },
        { opacity: 1, y: 0, pointerEvents: 'auto', duration: 0.45 },
        7.2
      );
      tl.to(
        stage05Ref.current,
        { opacity: 0, y: reducedMotion ? 0 : -24, pointerEvents: 'none', duration: 0.35 },
        8.05
      );

      // ── FINAL ALBUM COVER REVEAL (complete full 360° circle to upright!) ─
      tl.to(
        s,
        {
          cameraX: 0,
          cameraY: 0,
          cameraZ: zFramed(3.62),
          discX: 0,
          discY: 0.12,
          discRotX: reducedMotion ? 0 : -0.09,
          discRotY: reducedMotion ? 0 : 0.04,
          discRotZ: reducedMotion ? 0 : deg(-360),
          artworkMix: 1,
          sectorGlow: 0,
          duration: 1.05,
          ease: 'power2.inOut'
        },
        8.1
      );
      tl.to(ambientRef.current, { opacity: 0.72, duration: 0.95 }, 8.15);
      tl.fromTo(
        revealRef.current,
        { opacity: 0, y: reducedMotion ? 0 : 18, pointerEvents: 'none' },
        { opacity: 1, y: 0, pointerEvents: 'none', duration: 0.35 },
        8.45
      );
      tl.to(
        revealRef.current,
        { opacity: 0, y: reducedMotion ? 0 : -14, pointerEvents: 'none', duration: 0.25 },
        9.18
      );

      // ── FINAL CTA ───────────────────────────────────────────────────────
      tl.to(
        s,
        {
          cameraZ: zFramed(4.35),
          discY: isPortrait ? 0.32 : 0.36,
          discRotX: reducedMotion ? 0 : -0.04,
          discRotY: 0,
          duration: 0.7
        },
        9.25
      );
      tl.fromTo(
        ctaRef.current,
        { opacity: 0, y: reducedMotion ? 0 : 28, pointerEvents: 'none' },
        { opacity: 1, y: 0, pointerEvents: 'auto', duration: 0.5 },
        9.42
      );
      // Small hold at the end so the CTA settles comfortably
      tl.to({}, { duration: 0.25 }, 9.75);
    }, wrapper);

    const onResize = () => ScrollTrigger.refresh();
    window.addEventListener('resize', onResize, { passive: true });

    return () => {
      window.removeEventListener('resize', onResize);
      scrollTriggerRef.current = null;
      ctx.revert();
    };
  }, [viewportKey]);

  const currentMeta = TIMELINE_STOPS[activeStop];
  void currentMeta;

  return (
    <div className="cd-exp" ref={wrapperRef}>
      {/* Shared Global Navigation */}
      <GlobalNav
        activeRoute="landing"
        variant="overlay"
        onNavigateLanding={() => jumpToProgress(0)}
        onNavigateIdeaMachine={onStartCreating}
        onNavigateStudioWorkspace={onNavigateStudioWorkspace}
        onNavigateSavedProjects={onNavigateSavedProjects ?? onStartCreating}
        onNavigateProfile={onNavigateProfile}
        onStartNewProject={onStartNewProject}
        contextualAction={
          <button
            type="button"
            className="cd-exp__top-cta"
            onClick={onStartCreating}
          >
            Start Creating
          </button>
        }
      />

      {/* Pinned full-viewport 3D stage */}
      <div className="cd-exp__stage" ref={stageRef}>
        {/* Ambient Midnight Reverie slate/warm glow behind the giant disc */}
        <div ref={ambientRef} className="cd-exp__ambient" aria-hidden="true">
          <img
            src={coverArtwork}
            alt=""
            className="cd-exp__ambient-img"
            draggable={false}
          />
          <div className="cd-exp__ambient-scrim" />
        </div>

        {/* Real Three.js Giant 3D Compact Disc */}
        <GiantCdScene
          stateRef={cdStateRef}
          logoSrc={logoAsset}
          artworkSrc={coverArtwork}
        />

        {/* Subtle radial edge vignette keeping #080808 cinematic depth */}
        <div className="cd-exp__vignette" aria-hidden="true" />

        {/* OPENING OVERLAY — quiet spacer keeping hero uncluttered */}
        <div ref={openingRef} className="cd-exp__opening" aria-hidden="true" />

        {/* STAGE 00 — RECORD (Organic live audio recording waveform) */}
        <section
          ref={stage01Ref}
          className="cd-exp__overlay cd-exp__overlay--right"
          aria-label="00 — RECORD"
          aria-hidden={activeStop !== 1}
        >
          <p className="cd-exp__kicker">
            <span className="cd-exp__rec-dot" aria-hidden="true" />
            00 — Record
          </p>
          <h2 className="cd-exp__headline">Before the world hears it.</h2>
          <p className="cd-exp__copy">Your music, your moment. Let it begin.</p>

          <div className="cd-exp__rec-wave" aria-hidden="true">
            {WAVEFORM_BARS.slice(0, 42).map((h, i) => (
              <span
                key={i}
                className="cd-exp__rec-bar"
                style={{
                  height: `${Math.round(Math.max(0.2, h) * 100)}%`,
                  animationDelay: `${((i * 97) % 1400) / 1000}s`,
                  animationDuration: `${1.15 + ((i * 53) % 900) / 1000}s`
                }}
              />
            ))}
          </div>

          <div className="cd-exp__meta-row">
            <span>
              <span className="cd-exp__ivory">{SAMPLE_SONG.title}</span> · {SAMPLE_SONG.artist}
            </span>
            <span>
              {SAMPLE_SONG.genre} · {SAMPLE_SONG.bpm}
            </span>
          </div>
        </section>

        {/* STAGE 01 — UPLOAD (Distinct horizontal progress line filling left-to-right) */}
        <section
          ref={stage02Ref}
          className="cd-exp__overlay cd-exp__overlay--right"
          aria-label="01 — UPLOAD"
          aria-hidden={activeStop !== 2}
        >
          <p className="cd-exp__kicker">01 — Upload</p>
          <h2 className="cd-exp__headline">Bring your sound in.</h2>
          <p className="cd-exp__copy">
            Attach your local track or footage for release packaging.
          </p>

          <div className="cd-exp__upload-box">
            <div className="cd-exp__file-row">
              <div>
                <p className="cd-exp__file-name">{SAMPLE_SONG.fileName}</p>
                <p className="cd-exp__file-meta">
                  {SAMPLE_SONG.sampleRate} · {SAMPLE_SONG.fileSize} · {SAMPLE_SONG.duration}
                </p>
              </div>
              <span className="cd-exp__pct">{uploadPct}%</span>
            </div>

            <div
              className="cd-exp__progress-track"
              role="progressbar"
              aria-valuenow={uploadPct}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="cd-exp__progress-fill"
                style={{ width: `${uploadPct}%` }}
              />
            </div>

            <p className="cd-exp__footnote">
              {uploadPct >= 99
                ? 'Sample preview ready — your real media stays local in this browser.'
                : 'Previewing local media workflow for release packaging…'}
            </p>
          </div>
        </section>

        {/* STAGE 02 — TITLE IDEAS (Cover artwork + 3 selectable example titles) */}
        <section
          ref={stage03Ref}
          className="cd-exp__overlay cd-exp__overlay--right cd-exp__overlay--wide"
          aria-label="02 — TITLE IDEAS"
          aria-hidden={activeStop !== 3}
        >
          <p className="cd-exp__kicker">02 — Title Ideas</p>
          <h2 className="cd-exp__headline">Give your sound a name.</h2>
          <p className="cd-exp__copy">Make your music instantly recognisable.</p>

          <div className="cd-exp__titles-grid">
            <figure className="cd-exp__cover-figure">
              <img
                src={coverArtwork}
                alt={SAMPLE_SONG.coverAlt}
                className="cd-exp__cover-img"
                draggable={false}
              />
              <figcaption className="cd-exp__cover-cap">
                <span className="cd-exp__ivory">{SAMPLE_SONG.title}</span>
                <span>{SAMPLE_SONG.artist}</span>
              </figcaption>
            </figure>

            <div className="cd-exp__title-list">
              {SAMPLE_SONG.youtubeTitles.map((item, idx) => {
                const isSelected = selectedTitleId === item.id;
                const copyKey = `title-${item.id}`;
                return (
                  <div
                    key={item.id}
                    className={`cd-exp__title-row${isSelected ? ' is-selected' : ''}`}
                  >
                    <button
                      type="button"
                      className="cd-exp__title-select"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedTitleId(item.id)}
                    >
                      <span className="cd-exp__title-row-head">
                        <span>0{idx + 1} · {item.label}</span>
                        <span>{item.fitScore}</span>
                      </span>
                      <span className="cd-exp__title-row-text">{item.text}</span>
                    </button>
                    <div className="cd-exp__title-row-foot">
                      <span className="cd-exp__footnote">{item.note}</span>
                      <button
                        type="button"
                        className="cd-exp__copy-btn"
                        onClick={() => void handleCopy(copyKey, item.text)}
                      >
                        {copiedKey === copyKey ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  </div>
                );
              })}
              <p className="cd-exp__footnote cd-exp__titles-disclosure">
                Fictional preview — sample titles and fit percentages are illustrative.
              </p>
            </div>
          </div>
        </section>

        {/* STAGE 03 — DESCRIPTION (Actual generated music description preview) */}
        <section
          ref={stage04Ref}
          className="cd-exp__overlay cd-exp__overlay--right"
          aria-label="03 — DESCRIPTION"
          aria-hidden={activeStop !== 4}
        >
          <p className="cd-exp__kicker">03 — Description</p>
          <h2 className="cd-exp__headline">Tell the story behind your sound.</h2>
          <p className="cd-exp__copy">
            Give your music the introduction it deserves.
          </p>

          <div className="cd-exp__hairline" />

          <div className="cd-exp__editorial">
            {SAMPLE_SONG.youtubeDescription.split('\n\n').map((para, i) => (
              <p key={i}>{para}</p>
            ))}
          </div>

          <div className="cd-exp__meta-row">
            <span>{SAMPLE_SONG.title} · {SAMPLE_SONG.artist}</span>
            <button
              type="button"
              className="cd-exp__copy-btn"
              onClick={() =>
                void handleCopy('description', SAMPLE_SONG.youtubeDescription)
              }
            >
              {copiedKey === 'description' ? 'Copied' : 'Copy Description'}
            </button>
          </div>
        </section>

        {/* STAGE 04 — HASHTAGS (Interactive hashtag pills with Copy / Copy All) */}
        <section
          ref={stage05Ref}
          className="cd-exp__overlay cd-exp__overlay--right"
          aria-label="04 — HASHTAGS"
          aria-hidden={activeStop !== 5}
        >
          <p className="cd-exp__kicker">04 — Hashtags</p>
          <h2 className="cd-exp__headline">Make your music easier to find.</h2>
          <p className="cd-exp__copy">
            Reach the listeners who&apos;ll connect with your sound.
          </p>

          <div className="cd-exp__hashtags">
            {SAMPLE_SONG.hashtags.map((tag) => (
              <button
                key={tag}
                type="button"
                className="cd-exp__hashtag"
                onClick={() => void handleCopy(tag, tag)}
              >
                {tag}
                {copiedKey === tag && <span className="cd-exp__copied-mark">✓</span>}
              </button>
            ))}
          </div>

          <div className="cd-exp__meta-row">
            <span className="cd-exp__footnote">
              Select any tag to copy individually (sample output).
            </span>
            <button
              type="button"
              className="cd-exp__copy-btn"
              onClick={() =>
                void handleCopy('hashtags', SAMPLE_SONG.hashtags.join(' '))
              }
            >
              {copiedKey === 'hashtags' ? 'Copied All' : 'Copy All'}
            </button>
          </div>
        </section>

        {/* FINAL ALBUM COVER REVEAL CAPTION */}
        <section
          ref={revealRef}
          className="cd-exp__reveal-cap"
          aria-label="Final album cover reveal"
          aria-hidden={activeStop !== 6}
        >
          <p className="cd-exp__eyebrow">Release Complete</p>
          <h2 className="cd-exp__reveal-title">{SAMPLE_SONG.title}</h2>
          <p className="cd-exp__reveal-sub">
            {SAMPLE_SONG.artist} · {SAMPLE_SONG.genre} · {SAMPLE_SONG.duration}
          </p>
        </section>

        {/* FINAL CTA */}
        <section
          ref={ctaRef}
          className="cd-exp__cta"
          aria-label="Start creating"
          aria-hidden={activeStop !== 7}
        >
          <h2 className="cd-exp__cta-headline">Your song. Release-ready.</h2>
          <p className="cd-exp__cta-sub">
            Turn your creative ideas into YouTube-ready content with MuseLab.
          </p>
          <div className="cd-exp__cta-actions">
            <button
              type="button"
              className="cd-exp__cta-btn"
              onClick={onStartCreating}
            >
              START CREATING
            </button>
            <button
              type="button"
              className="cd-exp__cta-replay"
              onClick={() => jumpToProgress(0)}
            >
              Replay Disc
            </button>
          </div>
        </section>

        {/* Minimal chapter dot rail */}
        <nav className="cd-exp__rail" aria-label="Timeline stages">
          {TIMELINE_STOPS.map((stop, idx) => (
            <button
              key={stop.id}
              type="button"
              className={`cd-exp__rail-dot${idx === activeStop ? ' is-active' : ''}`}
              onClick={() => jumpToProgress(stop.scrollPos)}
              aria-label={`Jump to ${stop.label}`}
              title={`${stop.num} · ${stop.label}`}
            />
          ))}
        </nav>
      </div>
    </div>
  );
}

export default LandingPage;
