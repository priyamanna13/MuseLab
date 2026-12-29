import type {
  CoverVariation,
  StudioProjectContext,
  TitleIdeaItem
} from '../types/studio';
import { COVER_FORMAT_COPY } from '../types/studio';

/**
 * Clean service contract for future AI generation integration.
 * Replace `placeholderStudioGenerationService` with a real API client
 * without changing any Studio UI components.
 */
export interface StudioGenerationService {
  readonly isPlaceholderMode: boolean;
  generateCoverVariations(project: StudioProjectContext): Promise<CoverVariation[]>;
  generateTitles(project: StudioProjectContext): Promise<TitleIdeaItem[]>;
  regenerateTitle(
    project: StudioProjectContext,
    index: number
  ): Promise<TitleIdeaItem>;
  generateDescription(project: StudioProjectContext): Promise<string>;
  generateHashtags(project: StudioProjectContext): Promise<string>;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function slugifyTag(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .trim();
}

/**
 * Development-only placeholder implementation.
 * All outputs are explicitly tagged as placeholders so the UI never
 * pretends an AI backend is connected.
 */
export const placeholderStudioGenerationService: StudioGenerationService = {
  isPlaceholderMode: true,

  async generateCoverVariations(
    project: StudioProjectContext
  ): Promise<CoverVariation[]> {
    await wait(520);
    const { category, projectName, mood, genre } = project.brief;
    const formatCopy = COVER_FORMAT_COPY[category];
    const stamp = Date.now();

    return [1, 2, 3].map((idx) => ({
      id: `cover-placeholder-${stamp}-${idx}`,
      label: `${formatCopy.variationLabel} ${idx}`,
      source: 'generated-placeholder',
      imageUrl: null,
      aspect: formatCopy.aspect,
      isPlaceholder: true,
      note: `Development placeholder for "${projectName}" · ${genre} · ${mood}`
    }));
  },

  async generateTitles(project: StudioProjectContext): Promise<TitleIdeaItem[]> {
    await wait(440);
    const { projectName, categoryLabel, genre, mood } = project.brief;
    const stamp = Date.now();

    const templates = [
      `[Placeholder 1] ${projectName} — ${mood} ${categoryLabel} Title`,
      `[Placeholder 2] ${projectName} (${genre} Release Concept)`,
      `[Placeholder 3] ${mood} Session: ${projectName}`,
      `[Placeholder 4] ${projectName} · Official ${categoryLabel} Angle`,
      `[Placeholder 5] ${projectName} — Audience Hook Variant`
    ];

    return templates.map((text, idx) => ({
      id: `title-${stamp}-${idx + 1}`,
      text,
      isPlaceholder: true
    }));
  },

  async regenerateTitle(
    project: StudioProjectContext,
    index: number
  ): Promise<TitleIdeaItem> {
    await wait(360);
    const { projectName, mood, genre } = project.brief;
    const stamp = Date.now();
    return {
      id: `title-regen-${stamp}-${index}`,
      text: `[Placeholder ${index + 1} · Regenerated] ${projectName} (${mood} · ${genre})`,
      isPlaceholder: true
    };
  },

  async generateDescription(project: StudioProjectContext): Promise<string> {
    await wait(480);
    const {
      projectName,
      categoryLabel,
      creativeBrief,
      genre,
      mood,
      targetAudience,
      creativeDirections
    } = project.brief;

    return [
      `[Development Placeholder — AI service not yet connected]`,
      ``,
      `Promotional description draft slot for "${projectName}" (${categoryLabel}).`,
      `Source brief: ${creativeBrief}`,
      `Context: ${genre} · ${mood} · Audience: ${targetAudience} · Direction: ${creativeDirections.join(', ')}.`
    ].join('\n');
  },

  async generateHashtags(project: StudioProjectContext): Promise<string> {
    await wait(380);
    const { category, genre, mood, creativeDirections, projectName } = project.brief;
    const tags = new Set<string>([
      '#muselab',
      `#${slugifyTag(category)}`,
      `#${slugifyTag(genre)}`,
      `#${slugifyTag(mood)}`,
      ...creativeDirections.slice(0, 3).map((d) => `#${slugifyTag(d)}`),
      `#${slugifyTag(projectName)}`.slice(0, 28)
    ]);

    return Array.from(tags)
      .filter((t) => t.length > 1)
      .join(' ');
  }
};

/**
 * Extracts a single real image frame from a local video Object URL
 * at the given timestamp using an offscreen canvas.
 */
export async function extractVideoFrame(
  videoUrl: string,
  timeSeconds: number
): Promise<string> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.crossOrigin = 'anonymous';
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';

    const cleanup = () => {
      video.pause();
      video.removeAttribute('src');
      video.load();
    };

    const fail = (message: string) => {
      cleanup();
      reject(new Error(message));
    };

    video.onerror = () => fail('Could not read the uploaded video to extract a frame.');

    video.onloadedmetadata = () => {
      const safeDuration = Number.isFinite(video.duration) ? video.duration : 0;
      const clampedTime = Math.max(0, Math.min(timeSeconds, Math.max(0, safeDuration - 0.05)));
      video.currentTime = clampedTime;
    };

    video.onseeked = () => {
      try {
        const width = video.videoWidth || 1280;
        const height = video.videoHeight || 720;
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          fail('Canvas context unavailable for frame extraction.');
          return;
        }
        ctx.drawImage(video, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
        cleanup();
        resolve(dataUrl);
      } catch {
        fail('Unable to capture frame from this video format in the browser.');
      }
    };

    video.src = videoUrl;
  });
}

/**
 * Reads a user-uploaded cover image file into a browser object URL
 * with basic validation.
 */
export function validateCoverImageFile(file: File): { valid: boolean; error?: string } {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
  const allowedExt = /\.(jpe?g|png|webp|avif)$/i;
  if (!allowedTypes.includes(file.type) && !allowedExt.test(file.name)) {
    return {
      valid: false,
      error: 'Please upload a JPG, PNG, WebP, or AVIF image.'
    };
  }
  const maxBytes = 20 * 1024 * 1024;
  if (file.size > maxBytes) {
    return {
      valid: false,
      error: 'Cover image must be 20 MB or smaller.'
    };
  }
  return { valid: true };
}
