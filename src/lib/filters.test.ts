import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ADJUST,
  IDENTITY_MATRIX,
  applyColorMatrixToImageData,
  blendColorMatrix,
  buildCssFilter,
  getPresetById,
} from './filters';

test('blendColorMatrix returns identity at 0 and full preset at 1', () => {
  const warm = getPresetById('warm');
  assert.deepEqual(blendColorMatrix(warm, 0), IDENTITY_MATRIX);
  assert.deepEqual(blendColorMatrix(warm, 1), warm.matrix);

  // Clamping out of bounds
  assert.deepEqual(blendColorMatrix(warm, -0.5), IDENTITY_MATRIX);
  assert.deepEqual(blendColorMatrix(warm, 2.5), warm.matrix);

  // Midpoint interpolation
  const mid = blendColorMatrix(warm, 0.5);
  assert.ok(Math.abs(mid[0] - (1 + warm.matrix[0]) / 2) < 1e-6);
  assert.ok(Math.abs(mid[4] - warm.matrix[4] / 2) < 1e-6);
});

test('buildCssFilter produces none for original with default adjustments', () => {
  const orig = getPresetById('original');
  assert.equal(buildCssFilter(orig, 1, DEFAULT_ADJUST), 'none');
  assert.equal(buildCssFilter(getPresetById('slate'), 0, DEFAULT_ADJUST), 'none');
});

test('buildCssFilter scales preset intensity and applies adjustments', () => {
  const mono = getPresetById('mono');
  const fullMono = buildCssFilter(mono, 1, DEFAULT_ADJUST);
  assert.match(fullMono, /grayscale\(1\.000\)/);
  assert.match(fullMono, /contrast\(1\.180\)/);

  const halfMono = buildCssFilter(mono, 0.5, DEFAULT_ADJUST);
  assert.match(halfMono, /grayscale\(0\.500\)/);
  assert.match(halfMono, /contrast\(1\.090\)/);

  const warmAdj = buildCssFilter(getPresetById('original'), 1, {
    brightness: 20,
    contrast: -10,
    saturation: 25,
    warmth: 40,
  });
  assert.match(warmAdj, /brightness\(1\.200\)/);
  assert.match(warmAdj, /contrast\(0\.900\)/);
  assert.match(warmAdj, /saturate\(1\.250\)/);
  assert.match(warmAdj, /sepia\(0\.200\)/);

  const coolAdj = buildCssFilter(getPresetById('original'), 1, {
    ...DEFAULT_ADJUST,
    warmth: -50,
  });
  assert.match(coolAdj, /hue-rotate\(-18\.00deg\)/);
});

test('applyColorMatrixToImageData converts mono to neutral gray and clamps RGB', () => {
  const mono = getPresetById('mono');
  const buf = new Uint8ClampedArray([200, 100, 50, 255, 255, 255, 255, 180]);
  const fakeImageData = { data: buf, width: 2, height: 1 } as unknown as ImageData;

  const out = applyColorMatrixToImageData(fakeImageData, mono, 1, DEFAULT_ADJUST);
  // First pixel should have R == G == B and alpha preserved
  assert.equal(out.data[0], out.data[1]);
  assert.equal(out.data[1], out.data[2]);
  assert.equal(out.data[3], 255);
  // Second pixel alpha preserved and channels clamped <= 255
  assert.equal(out.data[7], 180);
  assert.ok(out.data[4] <= 255 && out.data[4] >= 0);
});
