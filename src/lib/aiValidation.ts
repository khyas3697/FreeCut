export const ALLOWED_LANGUAGES = ['en', 'ar', 'fr', 'es', 'de', 'tr'] as const;
export type AppLanguage = (typeof ALLOWED_LANGUAGES)[number];

export const ALLOWED_TONES = ['editorial', 'casual', 'minimal', 'marketing'] as const;
export type CaptionTone = (typeof ALLOWED_TONES)[number];

export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

export const ALLOWED_PRESET_IDS = [
  'original',
  'slate',
  'mono',
  'vivid',
  'warm',
  'teal_orange',
  'noir_35',
  'portra',
  'midnight',
] as const;

export const MAX_IMAGE_BASE64_CHARS = 6_000_000;

export interface AiImagePayload {
  imageBase64: string;
  mimeType: AllowedImageMimeType;
  language: AppLanguage;
  tone?: CaptionTone;
}

export interface GradeSuggestion {
  presetId: (typeof ALLOWED_PRESET_IDS)[number];
  intensity: number; // 0..100 integer
  brightness: number; // -50..50 integer
  contrast: number; // -50..50 integer
  saturation: number; // -50..50 integer
  warmth: number; // -50..50 integer
  reason: string;
}

export interface CaptionResult {
  caption: string;
  altText: string;
  hashtags: string[];
}

export const LANGUAGE_LABELS: Record<AppLanguage, string> = {
  en: 'English',
  ar: 'Arabic (العربية)',
  fr: 'French (Français)',
  es: 'Spanish (Español)',
  de: 'German (Deutsch)',
  tr: 'Turkish (Türkçe)',
};

export function isAllowedLanguage(value: unknown): value is AppLanguage {
  return typeof value === 'string' && (ALLOWED_LANGUAGES as readonly string[]).includes(value);
}

export function isAllowedTone(value: unknown): value is CaptionTone {
  return typeof value === 'string' && (ALLOWED_TONES as readonly string[]).includes(value);
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function cleanText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

export function validateAiImagePayload(
  body: unknown,
  requireTone = false
): { ok: true; data: AiImagePayload } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Invalid JSON request body.' };
  }
  const obj = body as Record<string, unknown>;

  const rawBase64 = typeof obj.imageBase64 === 'string' ? obj.imageBase64.trim() : '';
  // Strip optional data URL prefix if accidentally sent
  const stripped = rawBase64.includes(',') ? rawBase64.slice(rawBase64.indexOf(',') + 1) : rawBase64;
  if (!stripped || stripped.length < 32) {
    return { ok: false, error: 'A valid image payload is required.' };
  }
  if (stripped.length > MAX_IMAGE_BASE64_CHARS) {
    return { ok: false, error: 'Image is too large for AI analysis (max ~4.5 MB).' };
  }
  if (!/^[A-Za-z0-9+/=\s]+$/.test(stripped)) {
    return { ok: false, error: 'Image payload contains invalid base64 characters.' };
  }

  const mimeType = typeof obj.mimeType === 'string' ? obj.mimeType.trim().toLowerCase() : '';
  if (!(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(mimeType)) {
    return { ok: false, error: 'Supported image formats are JPEG, PNG, and WebP.' };
  }

  const language = isAllowedLanguage(obj.language) ? obj.language : 'en';

  let tone: CaptionTone | undefined;
  if (requireTone || obj.tone !== undefined) {
    if (obj.tone === undefined) {
      tone = 'editorial';
    } else if (isAllowedTone(obj.tone)) {
      tone = obj.tone;
    } else {
      return { ok: false, error: 'Unsupported caption tone.' };
    }
  }

  return {
    ok: true,
    data: {
      imageBase64: stripped.replace(/\s+/g, ''),
      mimeType: mimeType as AllowedImageMimeType,
      language,
      tone,
    },
  };
}

export function sanitizeGradeSuggestion(raw: unknown): GradeSuggestion {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const presetCandidate = typeof obj.presetId === 'string' ? obj.presetId.trim().toLowerCase() : '';
  const presetId = (ALLOWED_PRESET_IDS as readonly string[]).includes(presetCandidate)
    ? (presetCandidate as GradeSuggestion['presetId'])
    : 'original';

  return {
    presetId,
    intensity: clampInt(obj.intensity, 0, 100, 75),
    brightness: clampInt(obj.brightness, -50, 50, 0),
    contrast: clampInt(obj.contrast, -50, 50, 0),
    saturation: clampInt(obj.saturation, -50, 50, 0),
    warmth: clampInt(obj.warmth, -50, 50, 0),
    reason: cleanText(obj.reason, 220) || 'Balanced tonal recommendation for this image.',
  };
}

export function sanitizeCaptionResult(raw: unknown): CaptionResult {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rawTags = Array.isArray(obj.hashtags) ? obj.hashtags : [];
  const seen = new Set<string>();
  const hashtags: string[] = [];

  for (const tag of rawTags) {
    if (typeof tag !== 'string') continue;
    const normalized = tag.trim().replace(/^#+/, '').replace(/\s+/g, '').slice(0, 32);
    if (!normalized) continue;
    const key = normalized.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    hashtags.push(`#${normalized}`);
    if (hashtags.length >= 10) break;
  }

  return {
    caption: cleanText(obj.caption, 420),
    altText: cleanText(obj.altText, 240),
    hashtags,
  };
}
