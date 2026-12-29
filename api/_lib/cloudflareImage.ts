export interface CloudflareEnv {
  CLOUDFLARE_ACCOUNT_ID?: string;
  CLOUDFLARE_API_TOKEN?: string;
}

export interface CloudflareCoverVariation {
  id: string;
  label: string;
  imageUrl: string;
  aspect: '1:1';
  note: string;
}

export interface CloudflareApiResult {
  status: number;
  body: Record<string, unknown>;
}

const FLUX_MODEL = '@cf/black-forest-labs/flux-1-schnell';
const REQUEST_TIMEOUT_MS = 45_000;
const DEFAULT_STEPS = 4;

interface CoverBriefInput {
  category?: string;
  categoryLabel?: string;
  projectName?: string;
  creativeBrief?: string;
  genre?: string;
  mood?: string;
  targetAudience?: string;
  creativeDirections?: string[];
  otherDirection?: string;
  customInstructions?: string;
}

function clean(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function isQuotaError(status: number, message: string): boolean {
  if (status === 429 || status === 402) return true;
  return /quota|neuron|limit|exceeded|rate.?limit|daily|billing|exhausted/i.test(
    message
  );
}

const VARIATION_DIRECTIONS = [
  'Primary cinematic studio composition with bold atmospheric depth and balanced negative space.',
  'Alternate minimalist editorial framing using subtle contrast, texture, and poetic visual restraint.',
  'Alternate dramatic close-up lighting study emphasizing tactile surfaces and emotional resonance.'
];

function buildAlbumCoverPrompt(brief: CoverBriefInput, variationIdx: number): string {
  const title = clean(brief.projectName, 100).replace(/\s+/g, ' ');
  const genre = clean(brief.genre, 60).replace(/\s+/g, ' ');
  const mood = clean(brief.mood, 60).replace(/\s+/g, ' ');
  const story = clean(brief.creativeBrief, 360).replace(/\s+/g, ' ');
  const directions = Array.isArray(brief.creativeDirections)
    ? brief.creativeDirections.map((d) => clean(d, 60)).filter(Boolean).slice(0, 4)
    : [];
  const other = clean(brief.otherDirection, 100).replace(/\s+/g, ' ');
  const custom = clean(brief.customInstructions, 200).replace(/\s+/g, ' ');

  const parts = [
    'Square fine-art album cover photography, cinematic studio lighting, rich atmospheric depth, cohesive color palette, edge-to-edge visual composition with clean open surfaces and pure imagery only.',
    title ? `Theme: ${title}.` : '',
    genre ? `Genre: ${genre}.` : '',
    mood ? `Mood: ${mood}.` : '',
    story ? `Concept: ${story}.` : '',
    directions.length > 0 ? `Style: ${directions.join(', ')}.` : '',
    other ? `Direction: ${other}.` : '',
    custom ? `Notes: ${custom}.` : '',
    VARIATION_DIRECTIONS[variationIdx % VARIATION_DIRECTIONS.length]
  ];

  return parts.filter(Boolean).join(' ');
}

function detectImageMimeFromBase64(b64: string): string {
  if (b64.startsWith('iVBOR')) return 'image/png';
  if (b64.startsWith('UklGR')) return 'image/webp';
  return 'image/jpeg';
}

async function generateSingleFluxImage(params: {
  accountId: string;
  apiToken: string;
  prompt: string;
}): Promise<string> {
  const { accountId, apiToken, prompt } = params;
  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(
    accountId
  )}/ai/run/${FLUX_MODEL}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        prompt,
        steps: DEFAULT_STEPS
      }),
      signal: controller.signal
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw Object.assign(new Error('Image generation timed out. Please try again.'), {
        status: 504
      });
    }
    throw Object.assign(
      new Error('Unable to reach Cloudflare Workers AI. Please retry later.'),
      { status: 502 }
    );
  } finally {
    clearTimeout(timer);
  }

  const contentType = response.headers.get('content-type') || '';

  if (!response.ok) {
    let message = `Image generation failed (${response.status}).`;
    try {
      const errJson = (await response.json()) as {
        errors?: Array<{ message?: string; code?: number }>;
        error?: string;
      };
      const firstMsg = errJson.errors?.[0]?.message ?? errJson.error;
      if (firstMsg) message = firstMsg;
    } catch {
      // Keep default status message
    }

    if (isQuotaError(response.status, message)) {
      throw Object.assign(
        new Error(
          'Daily free AI cover quota reached. Upload a custom cover or extract a video frame, or try again after 00:00 UTC.'
        ),
        { status: 429, isQuota: true }
      );
    }

    if (response.status === 401 || response.status === 403) {
      throw Object.assign(
        new Error(
          'Cloudflare Workers AI authentication failed. Check server credentials.'
        ),
        { status: 502 }
      );
    }

    throw Object.assign(new Error(message), { status: response.status });
  }

  // Handle direct binary image responses if returned
  if (contentType.startsWith('image/')) {
    const buffer = Buffer.from(await response.arrayBuffer());
    const mime = contentType.split(';')[0].trim() || 'image/jpeg';
    return `data:${mime};base64,${buffer.toString('base64')}`;
  }

  // Standard Workers AI FLUX JSON response: { result: { image: "<base64>" }, success: true }
  const data = (await response.json().catch(() => null)) as {
    success?: boolean;
    result?: { image?: string };
    errors?: Array<{ message?: string }>;
  } | null;

  const base64Image = data?.result?.image;
  if (!base64Image || typeof base64Image !== 'string') {
    const errMsg = data?.errors?.[0]?.message ?? 'No image was returned by Cloudflare Workers AI.';
    if (isQuotaError(500, errMsg)) {
      throw Object.assign(
        new Error(
          'Daily free AI cover quota reached. Upload a custom cover or extract a video frame, or try again after 00:00 UTC.'
        ),
        { status: 429, isQuota: true }
      );
    }
    throw Object.assign(new Error(errMsg), { status: 502 });
  }

  const mime = detectImageMimeFromBase64(base64Image);
  return `data:${mime};base64,${base64Image}`;
}

export async function processCloudflareCoverRequest(
  rawBody: unknown,
  env: CloudflareEnv
): Promise<CloudflareApiResult> {
  const accountId = env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const apiToken = env.CLOUDFLARE_API_TOKEN?.trim();

  if (!accountId || !apiToken) {
    return {
      status: 503,
      body: {
        error:
          'Cloudflare Workers AI is not configured on the server yet. Add CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN, or upload a custom cover.'
      }
    };
  }

  if (!rawBody || typeof rawBody !== 'object') {
    return { status: 400, body: { error: 'Invalid request body.' } };
  }

  const payload = rawBody as { brief?: CoverBriefInput; count?: unknown };
  const brief = payload.brief;
  if (!brief || typeof brief !== 'object') {
    return { status: 400, body: { error: 'Missing project brief.' } };
  }

  if (!clean(brief.projectName, 160) || !clean(brief.creativeBrief, 2000)) {
    return {
      status: 400,
      body: { error: 'Project name and creative brief are required.' }
    };
  }

  // Strictly default to 1 cover; allow 3 only when explicitly requested
  const requestedCount = payload.count === 3 ? 3 : 1;
  const stamp = Date.now();
  const variations: CloudflareCoverVariation[] = [];

  for (let i = 0; i < requestedCount; i += 1) {
    const prompt = buildAlbumCoverPrompt(brief, i);

    try {
      const imageUrl = await generateSingleFluxImage({
        accountId,
        apiToken,
        prompt
      });
      variations.push({
        id: `cover-cf-${stamp}-${i + 1}`,
        label: requestedCount === 1 ? 'AI Cover' : `AI Cover ${i + 1}`,
        imageUrl,
        aspect: '1:1',
        note: 'Generated with Cloudflare Workers AI (FLUX.1-schnell)'
      });
    } catch (err) {
      const typedErr = err as Error & { status?: number; isQuota?: boolean };
      // Never auto-retry or keep calling after quota exhaustion
      if (typedErr.isQuota || variations.length === 0) {
        return {
          status: typedErr.status ?? 502,
          body: {
            error:
              typedErr.message ||
              'Could not generate album artwork with Cloudflare Workers AI.'
          }
        };
      }
      // If we already succeeded on at least 1 variation, return what succeeded
      break;
    }
  }

  return {
    status: 200,
    body: {
      provider: 'cloudflare',
      model: FLUX_MODEL,
      variations
    }
  };
}
