# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Independent musicians, music video creators, and short-film filmmakers preparing a release for publication (including YouTube and streaming/social distribution) who want to move from a raw creative concept and uploaded master file to a cohesive, release-ready promotional package without wrestling with scattered tools or generic AI dashboards.

Secondary audiences are inferred as creative directors, producers, or visual artists packaging client or collaborative releases (not yet explicitly confirmed).

## Product Purpose

MuseLab is an AI-powered creative production studio that transforms a structured creative brief and local media asset into release-ready music and video promotional assets: cover artwork/thumbnails/posters, release title ideas, promotional descriptions, and discovery hashtags.

Success means creators can enter with a track, music video, or short film, shape its creative direction cleanly, inspect honest generation states as outputs take form, refine or replace any asset (including custom cover uploads and extracted video frames), preview the work inside a tactile physical-release presentation, and save/reopen projects locally in the browser without losing edits.

## Positioning

MuseLab frames AI-assisted release packaging as a **music-production and creative-direction studio**, not a conventional SaaS form or analytics dashboard:

- **Physical release metaphor throughout**: from the scroll-driven 3D CD storytelling landing page (*Midnight Reverie* by Elara) to the Studio's square album sleeve and emerging polycarbonate CD centerpiece.
- **Living Creative Pipeline**: visualizes the real, independent API state of all four output streams (Visual, Titles, Description, Hashtags) flowing from a single editorial project origin into the finished release composition.
- **Honest AI transparency**: never fakes generation progress, never hides failures behind optimistic placeholders, explicitly labels placeholder outputs, and preserves user uploads, extracted video frames, and manual text edits alongside AI generation.

## Operating Context

MuseLab is structured around four connected web surfaces:

1. **Landing Page** (`src/pages/LandingPage.tsx`): Full-viewport scroll-driven 3D CD experience powered by Three.js (`GiantCdScene`) and GSAP `ScrollTrigger`, unfolding the fictional release *Midnight Reverie* by Elara across eight stops (`Disc`, `Record`, `Upload`, `Title Ideas`, `Description`, `Hashtags`, `Release`, `Create`).
2. **Idea Machine** (`src/pages/IdeaMachinePage.tsx`): Sequential 9-step progressive brief workspace organized across three phases—Initial Project Setup (`Project Format`, `Media Upload`), Creative Identity (`Project Name`, `Creative Brief`, `Mood`, `Creative Direction`), and Project Classification (`Genre`, `Target Audience`)—leading into `Generate Content` for Studio. Supports editing previous steps in place and revalidating uploaded media when the format changes.
3. **Studio** (`src/pages/StudioPage.tsx`): Full-width release production workspace combining:
   - **Living Creative Pipeline** (`GenerationFlowCanvas.tsx`): Collapsible editorial origin emblem and measured organic SVG signal network connected 1:1 to real API states for `Visual`, `Titles`, `Description`, and `Hashtags`, settling into a composed handoff stem above the CD stage.
   - **Physical CD Presentation** (`ReleaseCdStage.tsx`): Layered CSS/SVG square (1:1) album sleeve with an emerging polycarbonate CD disc, pointer-reactive tilt/sheen, title and cover source badge, and jump-to-controls action (zero extra WebGL context).
   - **Editorial Release Metadata** (`ReleaseMetadata.tsx`): Calm vertical editing sheet for release title, 5 selectable/individually regenerable title ideas, auto-resizing promotional description, hashtags with quick-copy pills, cover artwork/variation management, custom cover upload, video frame extraction, copy actions, and project save/update.
   - **Brief & Media Drawer** (`ProjectAssetsSidebar.tsx`): Accessible slide-over dialog displaying the submitted brief, media metadata/preview, and link back to Idea Machine without losing generated work on unchanged round-trips.
4. **Saved Projects** (`src/pages/SavedProjectsPage.tsx`): Client-side library backed by browser IndexedDB (`savedProjectsService.ts`) allowing creators to list, reopen, inspect, or delete saved projects with confirmation.

## Capabilities and Constraints

- **Supported project categories** (`src/types/studio.ts`, `src/data/ideaMachineConfig.ts`):
  - `music`: Square `1:1` Cover Artwork.
  - `music-video`: `16:9` Thumbnail / Cover Visual with video frame extraction.
  - `short-film`: `2:3` Poster / Key Art with video frame extraction.
- **Independent generation modules**: `cover`, `titles`, `description`, and `hashtags` generate, fail, retry, and regenerate independently. Automatic generation triggers on project entry or brief signature change (`buildBriefSignature`), preserving outputs on unchanged round-trips and when opening saved projects.
- **User control & edit preservation**: Explicit user selections (custom cover uploads, extracted video frames, edited titles/descriptions/hashtags) are preserved over automatic regeneration.
- **AI transparency & error recovery**: Real `idle`, `generating`, `completed`, and `error` states are surfaced directly; image quota/billing/429 errors provide clear recovery guidance to upload a custom cover or extract a video frame; placeholder mode outputs are explicitly labeled as placeholders.
- **Local-first storage & privacy**: Saved projects and media blobs persist locally in IndexedDB; media previews use browser object URLs cleaned up on removal/unmount. No user account or cloud sync system is implemented.
- **Deployment & backend boundaries**: Built with Vite, React 19, TypeScript, Three.js, and GSAP, with serverless API support in `api/` and `vercel.json`. AI integration and Cloudflare/Gemini backend configuration exist outside UI components via `studioGenerationService.ts`.
- **Undecided / not present**: User authentication, team collaboration, pricing/subscription tiers, analytics/metrics dashboards, and direct publishing to YouTube/Spotify/social platforms are not implemented and must not be fabricated.

## Brand Commitments

- **Name**: MuseLab (wordmark asset at `src/assets/muselab-logo.png`).
- **Voice & Tone**: Editorial, calm, confident, creative-first, and plain-spoken. Controls name their action (`Save Project`, `Update Project`, `Inspect brief & media`, `Upload / Frame`, `Retry`, `Regen`); errors explain the real issue and recovery path.
- **Identity principles**:
  - Cinematic, dark, editorial identity—never corporate SaaS or generic AI dashboard.
  - Creativity balanced with usability and clear information hierarchy.
  - Distinctive typography and intentional composition with breathing room.
  - Meaningful, functional motion tied to physical tactility or real generation state (never gratuitous ornament or fake progress).
  - Premium music-production atmosphere where the physical CD sleeve remains the Studio's visual centerpiece.

## Evidence on Hand

- **Real brand & showcase assets**:
  - `src/assets/muselab-logo.png` — Official MuseLab wordmark.
  - `src/assets/midnight-reverie-cover.jpg` — Original artwork used for the fictional showcase song *Midnight Reverie* by Elara.
  - `src/assets/idea-machine/` — Curated photography for project categories (`cat-music.jpg`, `cat-music-video.jpg`, `cat-short-film.jpg`) and 9 moods (`dreamy`, `melancholic`, `energetic`, `mysterious`, `nostalgic`, `uplifting`, `romantic`, `dark`, `peaceful`).
- **Fictional showcase copy** (`src/data/sampleSong.ts`): *Midnight Reverie* by Elara is explicitly labeled fictional (including sample title fit scores, CTR estimates, and projection notes) and is used strictly for the landing-page walkthrough—not as real customer proof or benchmarks.
- **Absences not to fabricate**: No real customer testimonials, user counts, press quotes, revenue/pricing claims, or verified conversion metrics exist in the repository.

## Product Principles

1. **Physical release over dashboard chrome** — Frame the workflow around crafting a tangible release (sleeve, disc, liner notes, title, discovery tags), not filling out generic software widgets.
2. **Real state honesty** — Every status indicator, animation, and error message reflects actual API/local state; zero fake progress bars, simulated completion, or disguised placeholders.
3. **Creator sovereignty** — Independent module retries, inline editing, custom cover uploads, and video frame extraction ensure the creator always has final say over AI drafts.
4. **Progressive focus** — Surface only what serves the current step (sequential Idea Machine entry, collapsible Living Creative Pipeline, slide-over Brief & Media drawer, calm single-column release metadata).
5. **Meaningful motion with stillness built in** — Motion clarifies storytelling (scroll-driven CD) or active work (stream-specific signal motion) and settles cleanly—or stops altogether under reduced-motion preferences.

## Accessibility & Inclusion

- **Reduced motion**: Supported across the landing page (`LandingPage.tsx`), Living Creative Pipeline (`GenerationFlowCanvas.tsx/.css`), CD centerpiece (`ReleaseCdStage.css`), metadata sheet (`ReleaseMetadata.css`), and Studio drawer (`StudioPage.css`) via `prefers-reduced-motion: reduce`.
- **Keyboard navigation & focus**: Native buttons and controls with visible `:focus-visible` outlines, Escape-key and focus-trapped slide-over Brief & Media drawer, and keyboard-accessible pipeline toggle/actions.
- **Screen readers**: Atomic `aria-live="polite"` status region on the Living Creative Pipeline summary, `role="status"` for error recovery messages, descriptive `aria-label` attributes, and semantic roles/headings across Idea Machine and Studio.
- **Responsive usability**: Verified across desktop (`1440×900`), laptop (`1024×768`), tablet (`768×1024`), and mobile (`390×844`) with enlarged touch targets on mobile controls and zero horizontal overflow on Studio's pipeline.
- **Open accessibility item**: Mobile header links outside `GenerationFlowCanvas` (`← Idea Machine`, `Saved Projects`, `Brief & Media`, `Update Project`) are currently smaller than `44px` tall on mobile portrait if audited later.
