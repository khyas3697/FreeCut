import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  ALLOWED_PRESET_IDS,
  LANGUAGE_LABELS,
  sanitizeCaptionResult,
  sanitizeGradeSuggestion,
  validateAiImagePayload,
} from './src/lib/aiValidation.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GEMINI_MODEL = 'gemini-helium';

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Lightweight per-IP sliding-window rate limiter (20 requests / minute)
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 20;
const ipHits = new Map<string, number[]>();

function checkRateLimit(req: Request): boolean {
  const ip =
    (typeof req.headers['x-forwarded-for'] === 'string'
      ? req.headers['x-forwarded-for'].split(',')[0]?.trim()
      : undefined) ||
    req.socket.remoteAddress ||
    'unknown';
  const now = Date.now();
  const hits = (ipHits.get(ip) ?? []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (hits.length >= RATE_MAX_REQUESTS) {
    ipHits.set(ip, hits);
    return false;
  }
  hits.push(now);
  ipHits.set(ip, hits);
  if (ipHits.size > 500) {
    for (const [key, list] of ipHits.entries()) {
      if (list.every((ts) => now - ts >= RATE_WINDOW_MS)) {
        ipHits.delete(key);
      }
    }
  }
  return true;
}

function handleUpstreamError(res: Response, err: unknown, action: string): void {
  const statusRaw = (err as { status?: number })?.status;
  const msg = err instanceof Error ? err.message : String(err);
  if (statusRaw === 429 || /rate limit|quota/i.test(msg)) {
    res.status(429).json({ error: `AI service rate limit reached while ${action}. Please retry shortly.` });
    return;
  }
  console.error(`AI error (${action}):`, msg.slice(0, 300));
  res.status(502).json({ error: `Could not complete ${action}. Please try again.` });
}

const GRADE_SCHEMA = {
  type: 'object',
  properties: {
    presetId: {
      type: 'string',
      enum: [...ALLOWED_PRESET_IDS],
    },
    intensity: { type: 'integer', minimum: 0, maximum: 100 },
    brightness: { type: 'integer', minimum: -50, maximum: 50 },
    contrast: { type: 'integer', minimum: -50, maximum: 50 },
    saturation: { type: 'integer', minimum: -50, maximum: 50 },
    warmth: { type: 'integer', minimum: -50, maximum: 50 },
    reason: { type: 'string' },
  },
  required: ['presetId', 'intensity', 'brightness', 'contrast', 'saturation', 'warmth', 'reason'],
  additionalProperties: false,
} as const;

const CAPTION_SCHEMA = {
  type: 'object',
  properties: {
    caption: { type: 'string' },
    altText: { type: 'string' },
    hashtags: {
      type: 'array',
      items: { type: 'string' },
      minItems: 3,
      maxItems: 8,
    },
  },
  required: ['caption', 'altText', 'hashtags'],
  additionalProperties: false,
} as const;

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '8mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, aiConfigured: Boolean(getAiClient()) });
  });

  app.post('/api/ai/suggest-grade', async (req, res) => {
    if (!checkRateLimit(req)) {
      res.status(429).json({ error: 'Too many AI requests. Please wait a moment and retry.' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to enable AI features.',
      });
      return;
    }

    const validated = validateAiImagePayload(req.body, false);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }

    const { imageBase64, mimeType, language } = validated.data;
    const langLabel = LANGUAGE_LABELS[language];

    try {
      const interaction = await ai.interactions.create({
        model: GEMINI_MODEL,
        store: false,
        generation_config: {
          thinking_level: 'low',
        },
        system_instruction: [
          'You are an expert photo colorist for the TrimVault studio editor.',
          `Available preset IDs: ${ALLOWED_PRESET_IDS.join(', ')}.`,
          'Analyze the photo lighting, mood, subject, and palette, then recommend the single best preset ID, intensity (0-100), and subtle tonal adjustments (-50 to +50).',
          `Write the "reason" field as ONE crisp sentence strictly in ${langLabel}.`,
          'Return only valid JSON matching the requested schema.',
        ].join(' '),
        input: [
          {
            type: 'text',
            text: `Suggest the ideal color grade and tonal adjustments for this photo. Write the reason in ${langLabel}.`,
          },
          {
            type: 'image',
            data: imageBase64,
            mime_type: mimeType,
          },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: GRADE_SCHEMA,
        },
      });

      const rawText = interaction.output_text;
      if (!rawText) {
        res.status(502).json({ error: 'AI returned an empty grade recommendation.' });
        return;
      }

      const parsed = JSON.parse(rawText) as unknown;
      const sanitized = sanitizeGradeSuggestion(parsed);
      res.json(sanitized);
    } catch (err) {
      handleUpstreamError(res, err, 'generating color grade');
    }
  });

  app.post('/api/ai/caption', async (req, res) => {
    if (!checkRateLimit(req)) {
      res.status(429).json({ error: 'Too many AI requests. Please wait a moment and retry.' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to enable AI features.',
      });
      return;
    }

    const validated = validateAiImagePayload(req.body, true);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }

    const { imageBase64, mimeType, language, tone = 'editorial' } = validated.data;
    const langLabel = LANGUAGE_LABELS[language];

    try {
      const interaction = await ai.interactions.create({
        model: GEMINI_MODEL,
        store: false,
        generation_config: {
          thinking_level: 'low',
        },
        system_instruction: [
          'You are a creative director and accessibility writer for TrimVault.',
          `Write ALL output fields (caption, altText, and hashtags) strictly in ${langLabel}.`,
          `Tone style: ${tone}.`,
          'Make the caption concise (1-2 sentences), authentic, and ready to post.',
          'Make altText purely descriptive and objective for screen readers.',
          'Provide 5-7 relevant hashtags without spaces.',
          'Return only valid JSON matching the requested schema.',
        ].join(' '),
        input: [
          {
            type: 'text',
            text: `Create a ${tone} social caption, accessible alt text, and relevant hashtags for this image in ${langLabel}.`,
          },
          {
            type: 'image',
            data: imageBase64,
            mime_type: mimeType,
          },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: CAPTION_SCHEMA,
        },
      });

      const rawText = interaction.output_text;
      if (!rawText) {
        res.status(502).json({ error: 'AI returned an empty caption response.' });
        return;
      }

      const parsed = JSON.parse(rawText) as unknown;
      const sanitized = sanitizeCaptionResult(parsed);
      if (!sanitized.caption) {
        res.status(502).json({ error: 'AI returned an incomplete caption response.' });
        return;
      }
      res.json(sanitized);
    } catch (err) {
      handleUpstreamError(res, err, 'generating captions');
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get(/^(?!\/api\/).*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TrimVault server listening on http://localhost:${PORT}`);
  });
}

void startServer();
