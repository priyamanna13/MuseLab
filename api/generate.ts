import type { IncomingMessage, ServerResponse } from 'node:http';
import { processCloudflareCoverRequest } from './_lib/cloudflareImage.ts';
import { processGenerateRequest } from './_lib/gemini.ts';

interface VercelRequest extends IncomingMessage {
  method?: string;
  body?: unknown;
}

interface VercelResponse extends ServerResponse {
  status?: (code: number) => VercelResponse;
  json?: (payload: Record<string, unknown>) => void;
}

function sendJson(res: VercelResponse, status: number, body: Record<string, unknown>): void {
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    res.status(status).json?.(body);
    return;
  }
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

function readJsonBody(req: VercelRequest): Promise<unknown> {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      try {
        return Promise.resolve(JSON.parse(req.body));
      } catch {
        return Promise.reject(new Error('Invalid JSON body.'));
      }
    }
    return Promise.resolve(req.body);
  }

  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk: Buffer | string) => {
      raw += chunk.toString();
      if (raw.length > 256 * 1024) {
        reject(new Error('Request payload too large.'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw.trim()) {
        resolve(null);
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON body.'));
      }
    });
    req.on('error', reject);
  });
}

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { error: 'Method not allowed. Use POST.' });
    return;
  }

  let parsedBody: unknown;
  try {
    parsedBody = await readJsonBody(req);
  } catch (err) {
    sendJson(res, 400, {
      error: err instanceof Error ? err.message : 'Invalid request body.'
    });
    return;
  }

  const isCoverAction =
    parsedBody &&
    typeof parsedBody === 'object' &&
    (parsedBody as { action?: unknown }).action === 'cover';

  const result = isCoverAction
    ? await processCloudflareCoverRequest(parsedBody, {
        CLOUDFLARE_ACCOUNT_ID: process.env.CLOUDFLARE_ACCOUNT_ID,
        CLOUDFLARE_API_TOKEN: process.env.CLOUDFLARE_API_TOKEN
      })
    : await processGenerateRequest(parsedBody, {
        GEMINI_API_KEY: process.env.GEMINI_API_KEY,
        GEMINI_TEXT_MODEL: process.env.GEMINI_TEXT_MODEL,
        GEMINI_IMAGE_MODEL: process.env.GEMINI_IMAGE_MODEL
      });

  sendJson(res, result.status, result.body);
}
