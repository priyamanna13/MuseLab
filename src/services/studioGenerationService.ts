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
  generateCoverVariations(
    project: StudioProjectContext,
    opts?: { count?: 1 | 3 }
  ): Promise<CoverVariation[]>;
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
    project: StudioProjectContext,
    opts?: { count?: 1 | 3 }
  ): Promise<CoverVariation[]> {
    await wait(520);
    const { category, projectName, mood, genre } = project.brief;
    const formatCopy = COVER_FORMAT_COPY[category];
    const stamp = Date.now();
    const count = opts?.count === 3 ? 3 : 1;

    return Array.from({ length: count }, (_, i) => i + 1).map((idx) => ({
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

type GenerateAction = 'cover' | 'titles' | 'title-item' | 'description' | 'hashtags';

const API_ENDPOINT = '/api/generate';
const TRANSIENT_RETRY_DELAY_MS = 1400;

const FRIENDLY_RETRY_MESSAGE =
  "Couldn't complete this just now. You can try again.";
const FRIENDLY_SLOW_MESSAGE =
  'Taking a little longer than expected. Your work is safe.';
const FRIENDLY_QUOTA_MESSAGE =
  'Daily generation limit reached. Your work is safe.';

function isPermanentOrQuotaError(status: number, rawMessage: string): boolean {
  if (status === 400 || status === 401 || status === 403 || status === 402) {
    return true;
  }
  return /limit:\s*0|quota|billing|daily|api.?key|unauthorized|forbidden|invalid.*key|permission|exhausted/i.test(
    rawMessage
  );
}

function isTransientTextError(status: number, rawMessage: string): boolean {
  if (isPermanentOrQuotaError(status, rawMessage)) return false;
  if (status === 503 || status === 502 || status === 504) return true;
  if (status === 429) {
    return /high demand|spike|temporar|overloaded|try again|unavailable|busy/i.test(
      rawMessage
    );
  }
  return /high demand|spike|temporar|overloaded|unavailable/i.test(rawMessage);
}

function toFriendlyTextError(
  status: number,
  rawMessage: string,
  wasTimeout: boolean
): string {
  if (wasTimeout) return FRIENDLY_SLOW_MESSAGE;
  if (isPermanentOrQuotaError(status, rawMessage) && /quota|limit|billing|daily|exhausted/i.test(rawMessage)) {
    return FRIENDLY_QUOTA_MESSAGE;
  }
  return FRIENDLY_RETRY_MESSAGE;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

async function callGenerateApi<T>(
  action: GenerateAction,
  project: StudioProjectContext,
  extra?: Record<string, unknown>,
  timeoutMs = 55_000
): Promise<T> {
  const isTextAction = action !== 'cover';
  const maxAttempts = isTextAction ? 2 : 1; // At most ONE automatic retry for transient text failures; NEVER retry cover

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(API_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          brief: {
            category: project.brief.category,
            categoryLabel: project.brief.categoryLabel,
            projectName: project.brief.projectName,
            creativeBrief: project.brief.creativeBrief,
            genre: project.brief.genre,
            mood: project.brief.mood,
            targetAudience: project.brief.targetAudience,
            creativeDirections: project.brief.creativeDirections,
            otherDirection: project.brief.otherDirection,
            customInstructions: project.brief.customInstructions
          },
          ...extra
        }),
        signal: controller.signal
      });

      const data = (await response.json().catch(() => null)) as
        | (T & { error?: string })
        | null;

      if (!response.ok) {
        const rawMessage =
          data?.error || `Generation request failed (${response.status}).`;

        if (!isTextAction) {
          throw new Error(rawMessage);
        }

        // Sanitized developer diagnostics (no credentials, headers, or brief contents)
        console.warn('[MuseLab AI]', {
          action,
          attempt,
          status: response.status,
          detail: rawMessage
        });

        const shouldRetry =
          attempt < maxAttempts && isTransientTextError(response.status, rawMessage);

        if (shouldRetry) {
          await sleep(TRANSIENT_RETRY_DELAY_MS);
          continue;
        }

        throw new Error(toFriendlyTextError(response.status, rawMessage, false));
      }

      if (!data) {
        if (!isTextAction) {
          throw new Error('Server returned an empty response.');
        }
        throw new Error(FRIENDLY_RETRY_MESSAGE);
      }

      return data;
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';

      if (!isTextAction) {
        if (isAbort) {
          throw new Error('Generation request timed out. Please retry.');
        }
        throw err instanceof Error
          ? err
          : new Error('Unable to reach the generation service.');
      }

      // Already converted to friendly message above
      if (
        err instanceof Error &&
        (err.message === FRIENDLY_RETRY_MESSAGE ||
          err.message === FRIENDLY_SLOW_MESSAGE ||
          err.message === FRIENDLY_QUOTA_MESSAGE)
      ) {
        throw err;
      }

      console.warn('[MuseLab AI]', {
        action,
        attempt,
        detail: err instanceof Error ? err.message : 'Network error'
      });

      throw new Error(toFriendlyTextError(0, '', isAbort));
    } finally {
      window.clearTimeout(timer);
    }
  }

  throw new Error(FRIENDLY_RETRY_MESSAGE);
}

/**
 * Real server-backed Google Gemini generation service.
 * Calls POST /api/generate so GEMINI_API_KEY stays strictly server-side.
 */
export const geminiStudioGenerationService: StudioGenerationService = {
  isPlaceholderMode: false,

  async generateCoverVariations(
    project: StudioProjectContext,
    opts?: { count?: 1 | 3 }
  ): Promise<CoverVariation[]> {
    const count = opts?.count === 3 ? 3 : 1;
    const data = await callGenerateApi<{
      variations?: Array<{
        id?: string;
        label?: string;
        imageUrl?: string;
        aspect?: CoverVariation['aspect'];
        note?: string;
      }>;
    }>('cover', project, { count }, count === 3 ? 110_000 : 55_000);

    const list = Array.isArray(data.variations) ? data.variations : [];
    const formatCopy = COVER_FORMAT_COPY[project.brief.category];

    const normalized: CoverVariation[] = list
      .filter((v) => typeof v.imageUrl === 'string' && v.imageUrl.length > 0)
      .map((v, idx) => ({
        id: v.id || `cover-ai-${Date.now()}-${idx + 1}`,
        label: v.label || (count === 1 ? 'AI Cover' : `AI Cover ${idx + 1}`),
        source: 'generated-ai',
        imageUrl: v.imageUrl ?? null,
        aspect: v.aspect ?? '1:1',
        isPlaceholder: false,
        note: v.note ?? formatCopy.variationLabel
      }));

    if (normalized.length === 0) {
      throw new Error('No artwork was returned by the image generator.');
    }

    return normalized;
  },

  async generateTitles(project: StudioProjectContext): Promise<TitleIdeaItem[]> {
    const data = await callGenerateApi<{ titles?: unknown }>('titles', project);
    const list = Array.isArray(data.titles) ? data.titles : [];
    const stamp = Date.now();
    const items = list
      .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
      .map((text, idx) => ({
        id: `title-${stamp}-${idx + 1}`,
        text: text.trim(),
        isPlaceholder: false
      }));

    if (items.length === 0) {
      throw new Error('No title ideas were returned by Gemini.');
    }

    return items;
  },

  async regenerateTitle(
    project: StudioProjectContext,
    index: number
  ): Promise<TitleIdeaItem> {
    const data = await callGenerateApi<{ title?: unknown }>(
      'title-item',
      project,
      { index }
    );
    const text = typeof data.title === 'string' ? data.title.trim() : '';
    if (!text) {
      throw new Error('Gemini returned an empty title.');
    }
    return {
      id: `title-regen-${Date.now()}-${index}`,
      text,
      isPlaceholder: false
    };
  },

  async generateDescription(project: StudioProjectContext): Promise<string> {
    const data = await callGenerateApi<{ description?: unknown }>(
      'description',
      project
    );
    const text =
      typeof data.description === 'string' ? data.description.trim() : '';
    if (!text) {
      throw new Error('Gemini returned an empty description.');
    }
    return text;
  },

  async generateHashtags(project: StudioProjectContext): Promise<string> {
    const data = await callGenerateApi<{ hashtags?: unknown }>(
      'hashtags',
      project
    );
    const text = typeof data.hashtags === 'string' ? data.hashtags.trim() : '';
    if (!text) {
      throw new Error('Gemini returned empty hashtags.');
    }
    return text;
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
