export type GenerateAction =
  | 'cover'
  | 'titles'
  | 'title-item'
  | 'description'
  | 'hashtags';

export type ProjectCategory = 'music' | 'music-video' | 'short-film';

export interface BriefPayload {
  category: ProjectCategory;
  categoryLabel: string;
  projectName: string;
  creativeBrief: string;
  genre: string;
  mood: string;
  targetAudience: string;
  creativeDirections: string[];
  otherDirection?: string;
  customInstructions?: string;
}

export interface ApiResult {
  status: number;
  body: Record<string, unknown>;
}

export interface GeminiEnv {
  GEMINI_API_KEY?: string;
  GEMINI_TEXT_MODEL?: string;
  GEMINI_IMAGE_MODEL?: string;
}

const DEFAULT_TEXT_MODEL = 'gemini-3.5-flash-lite';
const DEFAULT_IMAGE_MODEL = 'gemini-2.5-flash-image';
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const TEXT_TIMEOUT_MS = 25_000;
const IMAGE_TIMEOUT_MS = 45_000;

const VALID_ACTIONS = new Set<GenerateAction>([
  'cover',
  'titles',
  'title-item',
  'description',
  'hashtags'
]);

const VALID_CATEGORIES = new Set<ProjectCategory>([
  'music',
  'music-video',
  'short-film'
]);

const ASPECT_BY_CATEGORY: Record<ProjectCategory, '1:1' | '16:9' | '2:3'> = {
  music: '1:1',
  'music-video': '16:9',
  'short-film': '2:3'
};

const FORMAT_LABEL_BY_CATEGORY: Record<ProjectCategory, string> = {
  music: 'Square Artwork',
  'music-video': 'Visual Variation',
  'short-film': 'Poster Concept'
};

class ProviderError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function cleanString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function validateBrief(raw: unknown): BriefPayload {
  if (!raw || typeof raw !== 'object') {
    throw new ProviderError(400, 'Missing or invalid project brief.');
  }
  const obj = raw as Record<string, unknown>;
  const category = obj.category;
  if (typeof category !== 'string' || !VALID_CATEGORIES.has(category as ProjectCategory)) {
    throw new ProviderError(400, 'Invalid project category.');
  }

  const projectName = cleanString(obj.projectName, 160);
  const creativeBrief = cleanString(obj.creativeBrief, 2000);
  const genre = cleanString(obj.genre, 100);
  const mood = cleanString(obj.mood, 100);
  const targetAudience = cleanString(obj.targetAudience, 200);
  const categoryLabel =
    cleanString(obj.categoryLabel, 80) ||
    (category === 'music'
      ? 'Music'
      : category === 'music-video'
        ? 'Music Video'
        : 'Short Film');

  if (!projectName) {
    throw new ProviderError(400, 'Project name is required for generation.');
  }
  if (!creativeBrief) {
    throw new ProviderError(400, 'Creative brief is required for generation.');
  }

  const creativeDirections = Array.isArray(obj.creativeDirections)
    ? obj.creativeDirections
        .map((d) => cleanString(d, 120))
        .filter(Boolean)
        .slice(0, 10)
    : [];

  return {
    category: category as ProjectCategory,
    categoryLabel,
    projectName,
    creativeBrief,
    genre: genre || 'General',
    mood: mood || 'Atmospheric',
    targetAudience: targetAudience || 'General audience',
    creativeDirections,
    otherDirection: cleanString(obj.otherDirection, 200),
    customInstructions: cleanString(obj.customInstructions, 1000)
  };
}

function formatBriefContext(brief: BriefPayload): string {
  const directions = brief.creativeDirections.length
    ? brief.creativeDirections.join(', ')
    : 'Editorial & cohesive';
  const lines = [
    `Format: ${brief.categoryLabel} (${brief.category})`,
    `Project Name: ${brief.projectName}`,
    `Creative Brief: ${brief.creativeBrief}`,
    `Genre: ${brief.genre}`,
    `Mood: ${brief.mood}`,
    `Target Audience: ${brief.targetAudience}`,
    `Creative Direction: ${directions}`
  ];
  if (brief.otherDirection) {
    lines.push(`Additional Direction: ${brief.otherDirection}`);
  }
  if (brief.customInstructions) {
    lines.push(`Custom Instructions: ${brief.customInstructions}`);
  }
  return lines.join('\n');
}

interface GeminiPart {
  text?: string;
  inlineData?: {
    mimeType?: string;
    data?: string;
  };
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: GeminiPart[];
    };
    finishReason?: string;
  }>;
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

async function callGemini(params: {
  apiKey: string;
  model: string;
  payload: Record<string, unknown>;
  timeoutMs: number;
}): Promise<GeminiResponse> {
  const { apiKey, model, payload, timeoutMs } = params;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const url = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });

    const data = (await response.json().catch(() => null)) as GeminiResponse | null;

    if (!response.ok) {
      const providerMsg = data?.error?.message?.trim();
      if (response.status === 429) {
        const isImageQuotaZero =
          /image/i.test(model) && /limit:\s*0|free_tier/i.test(providerMsg || '');
        throw new ProviderError(
          429,
          isImageQuotaZero
            ? 'AI cover generation is unavailable on the current Gemini free tier (billing required). Upload a custom cover image or capture a video frame below to continue.'
            : 'Gemini rate limit reached. Please wait a moment and retry.'
        );
      }
      if (response.status === 401 || response.status === 403) {
        throw new ProviderError(
          502,
          providerMsg || 'Gemini API rejected the configured key. Verify GEMINI_API_KEY.'
        );
      }
      if (response.status === 404) {
        throw new ProviderError(
          502,
          providerMsg || `Gemini model "${model}" was not found or is unavailable.`
        );
      }
      throw new ProviderError(
        502,
        providerMsg || `Gemini request failed with status ${response.status}.`
      );
    }

    if (!data || !Array.isArray(data.candidates) || data.candidates.length === 0) {
      throw new ProviderError(502, 'Gemini returned an empty response.');
    }

    return data;
  } catch (err) {
    if (err instanceof ProviderError) throw err;
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ProviderError(
        504,
        'Gemini request timed out. Please retry in a moment.'
      );
    }
    throw new ProviderError(
      502,
      err instanceof Error ? err.message : 'Unable to reach Gemini API.'
    );
  } finally {
    clearTimeout(timer);
  }
}

function extractTextFromResponse(response: GeminiResponse): string {
  const parts = response.candidates?.[0]?.content?.parts ?? [];
  const text = parts
    .map((p) => (typeof p.text === 'string' ? p.text : ''))
    .join('')
    .trim();
  if (!text) {
    throw new ProviderError(502, 'Gemini did not return any text content.');
  }
  return text;
}

function parseJsonStrict<T>(rawText: string, label: string): T {
  const trimmed = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    throw new ProviderError(502, `Gemini returned malformed JSON for ${label}.`);
  }
}

async function generateTitles(
  brief: BriefPayload,
  apiKey: string,
  model: string
): Promise<ApiResult> {
  const prompt = [
    'You are a creative release strategist for MuseLab, helping independent musicians and filmmakers craft compelling release titles.',
    'Generate exactly 5 distinct, memorable, audience-ready title ideas tailored to the project brief below.',
    'Avoid quotation marks, numbering prefixes, or placeholder labels. Keep each title concise (under 85 characters).',
    '',
    formatBriefContext(brief)
  ].join('\n');

  const response = await callGemini({
    apiKey,
    model,
    timeoutMs: TEXT_TIMEOUT_MS,
    payload: {
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.85,
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            titles: {
              type: 'ARRAY',
              items: { type: 'STRING' }
            }
          },
          required: ['titles']
        }
      }
    }
  });

  const parsed = parseJsonStrict<{ titles?: unknown }>(
    extractTextFromResponse(response),
    'titles'
  );
  const titles = Array.isArray(parsed.titles)
    ? parsed.titles
        .map((t) => cleanString(t, 120))
        .filter(Boolean)
        .slice(0, 5)
    : [];

  if (titles.length === 0) {
    throw new ProviderError(502, 'Gemini returned no usable title ideas.');
  }

  return { status: 200, body: { titles, model } };
}

async function regenerateSingleTitle(
  brief: BriefPayload,
  index: number,
  apiKey: string,
  model: string
): Promise<ApiResult> {
  const angleHints = [
    'poetic and atmospheric',
    'bold and hook-driven',
    'editorial and understated',
    'cinematic and evocative',
    'minimal and memorable'
  ];
  const angle = angleHints[Math.abs(index) % angleHints.length];

  const prompt = [
    'You are a creative release strategist for MuseLab.',
    `Generate exactly 1 fresh, distinct release title idea with a ${angle} tone.`,
    'Avoid quotation marks, numbering prefixes, or placeholder labels. Keep it under 85 characters.',
    '',
    formatBriefContext(brief)
  ].join('\n');

  const response = await callGemini({
    apiKey,
    model,
    timeoutMs: TEXT_TIMEOUT_MS,
    payload: {
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.95,
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            title: { type: 'STRING' }
          },
          required: ['title']
        }
      }
    }
  });

  const parsed = parseJsonStrict<{ title?: unknown }>(
    extractTextFromResponse(response),
    'title regeneration'
  );
  const title = cleanString(parsed.title, 120);
  if (!title) {
    throw new ProviderError(502, 'Gemini returned an empty title.');
  }

  return { status: 200, body: { title, model } };
}

async function generateDescription(
  brief: BriefPayload,
  apiKey: string,
  model: string
): Promise<ApiResult> {
  const prompt = [
    'You are a creative copywriter for MuseLab.',
    'Write a polished, ready-to-publish promotional release description tailored to the project brief below.',
    'Structure it in 2–3 crisp paragraphs (roughly 90–160 words total). No hashtags, no markdown headers, no placeholder text.',
    'Match the mood, genre, audience, and creative direction naturally.',
    '',
    formatBriefContext(brief)
  ].join('\n');

  const response = await callGemini({
    apiKey,
    model,
    timeoutMs: TEXT_TIMEOUT_MS,
    payload: {
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.75,
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            description: { type: 'STRING' }
          },
          required: ['description']
        }
      }
    }
  });

  const parsed = parseJsonStrict<{ description?: unknown }>(
    extractTextFromResponse(response),
    'description'
  );
  const description = cleanString(parsed.description, 2500);
  if (!description) {
    throw new ProviderError(502, 'Gemini returned an empty description.');
  }

  return { status: 200, body: { description, model } };
}

async function generateHashtags(
  brief: BriefPayload,
  apiKey: string,
  model: string
): Promise<ApiResult> {
  const prompt = [
    'You are a release marketing strategist for MuseLab.',
    'Generate 10 to 14 relevant, discoverable hashtags tailored to the project brief below.',
    'Include a balanced mix of genre, mood, format, audience, and niche creative discovery tags.',
    'Return each tag as a single lowercase token starting with # and no spaces.',
    '',
    formatBriefContext(brief)
  ].join('\n');

  const response = await callGemini({
    apiKey,
    model,
    timeoutMs: TEXT_TIMEOUT_MS,
    payload: {
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.7,
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            hashtags: {
              type: 'ARRAY',
              items: { type: 'STRING' }
            }
          },
          required: ['hashtags']
        }
      }
    }
  });

  const parsed = parseJsonStrict<{ hashtags?: unknown }>(
    extractTextFromResponse(response),
    'hashtags'
  );
  const rawList = Array.isArray(parsed.hashtags) ? parsed.hashtags : [];
  const normalized = Array.from(
    new Set(
      rawList
        .map((tag) => cleanString(tag, 50).toLowerCase().replace(/[^a-z0-9#]+/g, ''))
        .map((tag) => (tag.startsWith('#') ? tag : `#${tag}`))
        .filter((tag) => tag.length > 2)
    )
  ).slice(0, 16);

  if (normalized.length === 0) {
    throw new ProviderError(502, 'Gemini returned no usable hashtags.');
  }

  return { status: 200, body: { hashtags: normalized.join(' '), model } };
}

async function generateSingleCover(params: {
  brief: BriefPayload;
  apiKey: string;
  model: string;
  variantIndex: number;
  directionHint: string;
}): Promise<{
  id: string;
  label: string;
  imageUrl: string;
  aspect: '1:1' | '16:9' | '2:3';
  note: string;
}> {
  const { brief, apiKey, model, variantIndex, directionHint } = params;
  const aspect = ASPECT_BY_CATEGORY[brief.category];
  const formatLabel = FORMAT_LABEL_BY_CATEGORY[brief.category];

  const aspectGuidance =
    aspect === '1:1'
      ? 'square 1:1 album cover composition'
      : aspect === '16:9'
        ? 'wide 16:9 cinematic music video thumbnail composition'
        : 'vertical 2:3 theatrical short film poster composition';

  const prompt = [
    `Create a stunning, gallery-grade ${aspectGuidance} for an independent ${brief.categoryLabel.toLowerCase()} release.`,
    `Visual approach: ${directionHint}.`,
    'Do NOT render any text, titles, logos, watermarks, or typography inside the image.',
    '',
    formatBriefContext(brief)
  ].join('\n');

  const response = await callGemini({
    apiKey,
    model,
    timeoutMs: IMAGE_TIMEOUT_MS,
    payload: {
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        responseModalities: ['IMAGE']
      }
    }
  });

  const parts = response.candidates?.[0]?.content?.parts ?? [];
  const imagePart = parts.find(
    (p) => typeof p.inlineData?.data === 'string' && p.inlineData.data.length > 0
  );

  if (!imagePart?.inlineData?.data) {
    throw new ProviderError(
      502,
      'Gemini image model did not return image data for this variation.'
    );
  }

  const mimeType = imagePart.inlineData.mimeType || 'image/png';
  return {
    id: `cover-gemini-${Date.now()}-${variantIndex}`,
    label: `${formatLabel} ${variantIndex}`,
    imageUrl: `data:${mimeType};base64,${imagePart.inlineData.data}`,
    aspect,
    note: directionHint
  };
}

async function generateCovers(
  brief: BriefPayload,
  apiKey: string,
  model: string
): Promise<ApiResult> {
  const directions = [
    'Editorial minimalism with dramatic chiaroscuro lighting and tactile analog film grain',
    'Atmospheric cinematic photography with subtle environmental depth and refined color grading',
    'Abstract symbolic art direction inspired by light refraction, shadow play, and modern gallery prints'
  ];

  const settled = await Promise.allSettled(
    directions.map((directionHint, idx) =>
      generateSingleCover({
        brief,
        apiKey,
        model,
        variantIndex: idx + 1,
        directionHint
      })
    )
  );

  const variations = settled
    .filter(
      (
        result
      ): result is PromiseFulfilledResult<
        Awaited<ReturnType<typeof generateSingleCover>>
      > => result.status === 'fulfilled'
    )
    .map((r) => r.value);

  if (variations.length === 0) {
    const firstRejection = settled.find(
      (r): r is PromiseRejectedResult => r.status === 'rejected'
    );
    const reason = firstRejection?.reason;
    if (reason instanceof ProviderError) throw reason;
    throw new ProviderError(
      502,
      reason instanceof Error
        ? reason.message
        : 'Could not generate cover artwork variations.'
    );
  }

  return { status: 200, body: { variations, model } };
}

export async function processGenerateRequest(
  rawBody: unknown,
  env: GeminiEnv
): Promise<ApiResult> {
  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return {
      status: 503,
      body: {
        error:
          'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY to your .env.local (local dev) or Vercel Environment Variables (production) and retry.'
      }
    };
  }

  try {
    if (!rawBody || typeof rawBody !== 'object') {
      throw new ProviderError(400, 'Request body must be a JSON object.');
    }

    const body = rawBody as Record<string, unknown>;
    const action = body.action;
    if (typeof action !== 'string' || !VALID_ACTIONS.has(action as GenerateAction)) {
      throw new ProviderError(400, 'Invalid generation action requested.');
    }

    const brief = validateBrief(body.brief);
    const textModel = env.GEMINI_TEXT_MODEL?.trim() || DEFAULT_TEXT_MODEL;
    const imageModel = env.GEMINI_IMAGE_MODEL?.trim() || DEFAULT_IMAGE_MODEL;

    switch (action as GenerateAction) {
      case 'cover':
        return await generateCovers(brief, apiKey, imageModel);
      case 'titles':
        return await generateTitles(brief, apiKey, textModel);
      case 'title-item': {
        const index =
          typeof body.index === 'number' && Number.isFinite(body.index)
            ? body.index
            : 0;
        return await regenerateSingleTitle(brief, index, apiKey, textModel);
      }
      case 'description':
        return await generateDescription(brief, apiKey, textModel);
      case 'hashtags':
        return await generateHashtags(brief, apiKey, textModel);
    }
  } catch (err) {
    if (err instanceof ProviderError) {
      return {
        status: err.status,
        body: { error: err.message }
      };
    }
    return {
      status: 500,
      body: {
        error:
          err instanceof Error
            ? err.message
            : 'Unexpected error while generating content.'
      }
    };
  }
}
