import type { AdjustValues, FilterPreset } from '../types';

export const DEFAULT_ADJUST: AdjustValues = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  warmth: 0,
};

export const IDENTITY_MATRIX: number[] = [
  1, 0, 0, 0, 0,
  0, 1, 0, 0, 0,
  0, 0, 1, 0, 0,
  0, 0, 0, 1, 0,
];

export const FILTER_PRESETS: FilterPreset[] = [
  // Core 5 presets matching Stitch Edit___Filters.html
  {
    id: 'original',
    name: 'Original',
    group: 'core',
    description: 'No color filter applied',
    cssFilter: '',
    matrix: [...IDENTITY_MATRIX],
  },
  {
    id: 'slate',
    name: 'Slate',
    group: 'core',
    description: 'Cool architectural contrast',
    cssFilter: 'contrast(1.14) saturate(0.8) brightness(0.97)',
    matrix: [
      1.08, 0.04, 0.02, 0, -10,
      0.03, 1.09, 0.02, 0, -9,
      0.02, 0.05, 1.12, 0, -5,
      0, 0, 0, 1, 0,
    ],
  },
  {
    id: 'mono',
    name: 'Mono',
    group: 'core',
    description: 'High-contrast monochrome',
    cssFilter: 'grayscale(1) contrast(1.18)',
    matrix: [
      0.35, 0.62, 0.09, 0, -10,
      0.35, 0.62, 0.09, 0, -10,
      0.35, 0.62, 0.09, 0, -10,
      0, 0, 0, 1, 0,
    ],
  },
  {
    id: 'vivid',
    name: 'Vivid',
    group: 'core',
    description: 'Punchy social saturation',
    cssFilter: 'contrast(1.15) saturate(1.35)',
    matrix: [
      1.28, -0.14, -0.14, 0, -4,
      -0.14, 1.28, -0.14, 0, -4,
      -0.14, -0.14, 1.28, 0, -4,
      0, 0, 0, 1, 0,
    ],
  },
  {
    id: 'warm',
    name: 'Warm',
    group: 'core',
    description: 'Golden afternoon tint',
    cssFilter: 'sepia(0.25) saturate(1.15) brightness(1.03)',
    matrix: [
      1.15, 0.04, 0, 0, 12,
      0.02, 1.04, 0, 0, 4,
      0, 0.02, 0.86, 0, -10,
      0, 0, 0, 1, 0,
    ],
  },
  // Cinema pack presets matching prompt.txt
  {
    id: 'teal_orange',
    name: 'Teal & Amber',
    group: 'cinema',
    description: 'Widescreen cinema grade',
    cssFilter: 'contrast(1.18) saturate(1.12) hue-rotate(-6deg)',
    matrix: [
      1.18, -0.04, -0.08, 0, 9,
      -0.04, 1.04, 0.05, 0, 0,
      -0.10, 0.14, 1.20, 0, 8,
      0, 0, 0, 1, 0,
    ],
  },
  {
    id: 'noir_35',
    name: 'Noir 35mm',
    group: 'cinema',
    description: 'Deep film-stock shadows',
    cssFilter: 'grayscale(1) contrast(1.36) brightness(0.92)',
    matrix: [
      0.42, 0.68, 0.10, 0, -24,
      0.40, 0.66, 0.10, 0, -22,
      0.36, 0.60, 0.08, 0, -18,
      0, 0, 0, 1, 0,
    ],
  },
  {
    id: 'portra',
    name: 'Portra',
    group: 'cinema',
    description: 'Soft analog skin tones',
    cssFilter: 'contrast(0.96) saturate(1.08) sepia(0.14) brightness(1.04)',
    matrix: [
      1.10, 0.06, 0, 0, 12,
      0.02, 1.05, 0.02, 0, 7,
      0, 0.04, 0.91, 0, 4,
      0, 0, 0, 1, 0,
    ],
  },
  {
    id: 'midnight',
    name: 'Midnight',
    group: 'cinema',
    description: 'Deep shadows & crisp blues',
    cssFilter: 'contrast(1.16) brightness(0.93) saturate(1.05) hue-rotate(8deg)',
    matrix: [
      0.92, 0, 0.08, 0, -12,
      0, 0.98, 0.06, 0, -8,
      0.06, 0.10, 1.24, 0, 10,
      0, 0, 0, 1, 0,
    ],
  },
];

export const CORE_PRESETS = FILTER_PRESETS.filter((p) => p.group === 'core');
export const CINEMA_PRESETS = FILTER_PRESETS.filter((p) => p.group === 'cinema');

export function getPresetById(id: string): FilterPreset {
  return FILTER_PRESETS.find((p) => p.id === id) ?? FILTER_PRESETS[0];
}

function clamp255(value: number): number {
  return value < 0 ? 0 : value > 255 ? 255 : value;
}

/** Blend 4x5 matrix between identity and preset matrix by intensity (0..1). */
export function blendColorMatrix(preset: FilterPreset, intensity: number): number[] {
  const t = Math.max(0, Math.min(1, intensity));
  return IDENTITY_MATRIX.map((idVal, i) => idVal + (preset.matrix[i] - idVal) * t);
}

/**
 * Compute CSS filter string for instant GPU-accelerated live previews
 * on images, thumbnails, and video elements.
 */
export function buildCssFilter(
  preset: FilterPreset,
  intensity: number,
  adjust: AdjustValues
): string {
  const t = Math.max(0, Math.min(1, intensity));
  const parts: string[] = [];

  if (preset.id !== 'original' && t > 0) {
    // Interpolate preset CSS parameters gently based on intensity
    if (preset.id === 'slate') {
      parts.push(`contrast(${(1 + 0.14 * t).toFixed(3)})`);
      parts.push(`saturate(${(1 - 0.2 * t).toFixed(3)})`);
      parts.push(`brightness(${(1 - 0.03 * t).toFixed(3)})`);
    } else if (preset.id === 'mono') {
      parts.push(`grayscale(${t.toFixed(3)})`);
      parts.push(`contrast(${(1 + 0.18 * t).toFixed(3)})`);
    } else if (preset.id === 'vivid') {
      parts.push(`contrast(${(1 + 0.15 * t).toFixed(3)})`);
      parts.push(`saturate(${(1 + 0.35 * t).toFixed(3)})`);
    } else if (preset.id === 'warm') {
      parts.push(`sepia(${(0.25 * t).toFixed(3)})`);
      parts.push(`saturate(${(1 + 0.15 * t).toFixed(3)})`);
      parts.push(`brightness(${(1 + 0.03 * t).toFixed(3)})`);
    } else if (preset.id === 'teal_orange') {
      parts.push(`contrast(${(1 + 0.18 * t).toFixed(3)})`);
      parts.push(`saturate(${(1 + 0.12 * t).toFixed(3)})`);
      parts.push(`hue-rotate(${(-6 * t).toFixed(2)}deg)`);
    } else if (preset.id === 'noir_35') {
      parts.push(`grayscale(${t.toFixed(3)})`);
      parts.push(`contrast(${(1 + 0.36 * t).toFixed(3)})`);
      parts.push(`brightness(${(1 - 0.08 * t).toFixed(3)})`);
    } else if (preset.id === 'portra') {
      parts.push(`contrast(${(1 - 0.04 * t).toFixed(3)})`);
      parts.push(`saturate(${(1 + 0.08 * t).toFixed(3)})`);
      parts.push(`sepia(${(0.14 * t).toFixed(3)})`);
      parts.push(`brightness(${(1 + 0.04 * t).toFixed(3)})`);
    } else if (preset.id === 'midnight') {
      parts.push(`contrast(${(1 + 0.16 * t).toFixed(3)})`);
      parts.push(`brightness(${(1 - 0.07 * t).toFixed(3)})`);
      parts.push(`saturate(${(1 + 0.05 * t).toFixed(3)})`);
      parts.push(`hue-rotate(${(8 * t).toFixed(2)}deg)`);
    }
  }

  const b = 1 + adjust.brightness / 100;
  const c = 1 + adjust.contrast / 100;
  const s = 1 + adjust.saturation / 100;

  if (adjust.brightness !== 0) parts.push(`brightness(${b.toFixed(3)})`);
  if (adjust.contrast !== 0) parts.push(`contrast(${c.toFixed(3)})`);
  if (adjust.saturation !== 0) parts.push(`saturate(${s.toFixed(3)})`);
  if (adjust.warmth > 0) {
    parts.push(`sepia(${((adjust.warmth / 100) * 0.5).toFixed(3)})`);
  } else if (adjust.warmth < 0) {
    parts.push(`hue-rotate(${((adjust.warmth / 50) * 18).toFixed(2)}deg)`);
  }

  return parts.length > 0 ? parts.join(' ') : 'none';
}

/**
 * Pixel-accurate 4x5 ColorMatrix + Adjustments pass on canvas ImageData
 * for deterministic, offline image exports.
 */
export function applyColorMatrixToImageData(
  imageData: ImageData,
  preset: FilterPreset,
  intensity: number,
  adjust: AdjustValues
): ImageData {
  const data = imageData.data;
  const m = blendColorMatrix(preset, intensity);

  const brightOffset = adjust.brightness * 1.4;
  const contrastFactor = Math.max(0.2, 1 + adjust.contrast / 100);
  const satFactor = Math.max(0, 1 + adjust.saturation / 100);
  const warmthShift = adjust.warmth * 0.45;

  for (let i = 0; i < data.length; i += 4) {
    const r0 = data[i];
    const g0 = data[i + 1];
    const b0 = data[i + 2];

    // 1. Preset 4x5 ColorMatrix
    let r = m[0] * r0 + m[1] * g0 + m[2] * b0 + m[4];
    let g = m[5] * r0 + m[6] * g0 + m[7] * b0 + m[9];
    let b = m[10] * r0 + m[11] * g0 + m[12] * b0 + m[14];

    // 2. Brightness & Contrast
    r = (r - 128) * contrastFactor + 128 + brightOffset;
    g = (g - 128) * contrastFactor + 128 + brightOffset;
    b = (b - 128) * contrastFactor + 128 + brightOffset;

    // 3. Saturation
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    r = lum + (r - lum) * satFactor;
    g = lum + (g - lum) * satFactor;
    b = lum + (b - lum) * satFactor;

    // 4. Warmth / Cool balance
    r += warmthShift;
    b -= warmthShift;

    data[i] = clamp255(r);
    data[i + 1] = clamp255(g);
    data[i + 2] = clamp255(b);
  }

  return imageData;
}
