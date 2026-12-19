import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALLOWED_LANGUAGES,
  MAX_IMAGE_BASE64_CHARS,
  sanitizeCaptionResult,
  sanitizeGradeSuggestion,
  validateAiImagePayload,
} from './aiValidation.ts';
import { TRANSLATIONS, getLanguageDir } from './i18n.ts';

const VALID_BASE64 = 'A'.repeat(64);

test('validateAiImagePayload accepts valid image payload and strips data URL prefix', () => {
  const result = validateAiImagePayload({
    imageBase64: `data:image/jpeg;base64,${VALID_BASE64}`,
    mimeType: 'image/jpeg',
    language: 'ar',
    tone: 'minimal',
  }, true);
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.data.imageBase64, VALID_BASE64);
    assert.equal(result.data.language, 'ar');
    assert.equal(result.data.tone, 'minimal');
    assert.equal(result.data.mimeType, 'image/jpeg');
  }
});

test('validateAiImagePayload rejects unsupported mime types and oversized payloads', () => {
  const badMime = validateAiImagePayload({
    imageBase64: VALID_BASE64,
    mimeType: 'image/svg+xml',
    language: 'en',
  });
  assert.equal(badMime.ok, false);

  const oversized = validateAiImagePayload({
    imageBase64: 'A'.repeat(MAX_IMAGE_BASE64_CHARS + 10),
    mimeType: 'image/png',
    language: 'en',
  });
  assert.equal(oversized.ok, false);
});

test('validateAiImagePayload defaults invalid language to en and rejects bad tone', () => {
  const fallbackLang = validateAiImagePayload({
    imageBase64: VALID_BASE64,
    mimeType: 'image/webp',
    language: 'xx',
  });
  assert.equal(fallbackLang.ok, true);
  if (fallbackLang.ok) {
    assert.equal(fallbackLang.data.language, 'en');
  }

  const badTone = validateAiImagePayload({
    imageBase64: VALID_BASE64,
    mimeType: 'image/jpeg',
    language: 'fr',
    tone: 'sarcastic',
  }, true);
  assert.equal(badTone.ok, false);
});

test('sanitizeGradeSuggestion clamps ranges and falls back unknown preset to original', () => {
  const out = sanitizeGradeSuggestion({
    presetId: 'unknown_lut',
    intensity: 180,
    brightness: -99,
    contrast: 80,
    saturation: 12.6,
    warmth: -14.2,
    reason: '  Crisp   tones  ',
  });
  assert.equal(out.presetId, 'original');
  assert.equal(out.intensity, 100);
  assert.equal(out.brightness, -50);
  assert.equal(out.contrast, 50);
  assert.equal(out.saturation, 13);
  assert.equal(out.warmth, -14);
  assert.equal(out.reason, 'Crisp tones');
});

test('sanitizeCaptionResult deduplicates and prefixes hashtags capped at 10', () => {
  const out = sanitizeCaptionResult({
    caption: 'Quiet concrete geometry at dusk.',
    altText: 'Concrete atrium bathed in evening light.',
    hashtags: ['Architecture', '#architecture', 'Minimal Design', '1', '2', '3', '4', '5', '6', '7', '8', '9'],
  });
  assert.equal(out.hashtags.length, 10);
  assert.equal(out.hashtags[0], '#Architecture');
  assert.equal(out.hashtags[1], '#MinimalDesign');
});

test('all 6 languages have complete non-empty translation keys matching en and proper RTL dir', () => {
  const enKeys = Object.keys(TRANSLATIONS.en).sort();
  assert.equal(getLanguageDir('ar'), 'rtl');
  assert.equal(getLanguageDir('en'), 'ltr');
  assert.equal(getLanguageDir('fr'), 'ltr');

  for (const lang of ALLOWED_LANGUAGES) {
    const dict = TRANSLATIONS[lang];
    const keys = Object.keys(dict).sort();
    assert.deepEqual(keys, enKeys, `Missing or extra keys for language: ${lang}`);
    for (const k of enKeys) {
      const val = dict[k as keyof typeof dict];
      assert.equal(typeof val, 'string', `Expected string for ${lang}.${k}`);
      assert.ok(val.trim().length > 0, `Empty translation for ${lang}.${k}`);
    }
  }
});
