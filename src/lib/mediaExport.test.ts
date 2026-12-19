import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildExportFilename,
  computeCropRectForRatio,
  formatBytes,
  formatExtension,
  formatTimecode,
  getRatioValue,
  snapCropPixels,
} from './mediaExport';

test('formatBytes formats zero, kilobytes, and megabytes cleanly', () => {
  assert.equal(formatBytes(0), '0 KB');
  assert.equal(formatBytes(-10), '0 KB');
  assert.equal(formatBytes(512), '1 KB');
  assert.equal(formatBytes(655360), '640 KB');
  assert.equal(formatBytes(3355443), '3.2 MB');
  assert.equal(formatBytes(15518924), '14.8 MB');
});

test('formatTimecode handles tenths, minutes, and clamps negative values', () => {
  assert.equal(formatTimecode(0), '00:00.0');
  assert.equal(formatTimecode(-4.2), '00:00.0');
  assert.equal(formatTimecode(4.2), '00:04.2');
  assert.equal(formatTimecode(14.6), '00:14.6');
  assert.equal(formatTimecode(75.4), '01:15.4');
});

test('computeCropRectForRatio stays within normalized [0,1] bounds and matches ratio', () => {
  const containerAspect = 3 / 4;
  for (const key of ['free', '1:1', '4:5', '9:16', '16:9'] as const) {
    const rect = computeCropRectForRatio(key, containerAspect);
    assert.ok(rect.x >= 0 && rect.y >= 0, `${key}: x/y non-negative`);
    assert.ok(rect.w > 0 && rect.h > 0, `${key}: w/h positive`);
    assert.ok(rect.x + rect.w <= 1.0001, `${key}: right bound <= 1`);
    assert.ok(rect.y + rect.h <= 1.0001, `${key}: bottom bound <= 1`);

    const expected = getRatioValue(key);
    if (expected) {
      const actualVisualAspect = (rect.w * containerAspect) / rect.h;
      assert.ok(
        Math.abs(actualVisualAspect - expected) < 0.02,
        `${key}: expected visual aspect ${expected}, got ${actualVisualAspect}`
      );
    }
  }
});

test('snapCropPixels locks 1:1 and 4:5 pixel dimensions accurately across rotations', () => {
  // Portrait 896x1200 with 1:1 crop
  const rectPortrait = computeCropRectForRatio('1:1', 896 / 1200);
  const pxPortrait = snapCropPixels(896, 1200, rectPortrait, 1);
  assert.equal(pxPortrait.cw, pxPortrait.ch);

  // Rotated landscape 1200x896 with 1:1 crop
  const rectLandscape = computeCropRectForRatio('1:1', 1200 / 896);
  const pxLandscape = snapCropPixels(1200, 896, rectLandscape, 1);
  assert.equal(pxLandscape.cw, pxLandscape.ch);

  // 4:5 crop on landscape
  const rect45 = computeCropRectForRatio('4:5', 1200 / 896);
  const px45 = snapCropPixels(1200, 896, rect45, 4 / 5);
  assert.ok(Math.abs(px45.cw / px45.ch - 0.8) < 0.01);
});

test('buildExportFilename and formatExtension sanitize output names', () => {
  assert.equal(formatExtension('image/jpeg'), 'jpg');
  assert.equal(formatExtension('image/webp'), 'webp');
  assert.equal(formatExtension('image/png'), 'png');

  assert.equal(
    buildExportFilename('My Photo (1).png', '4x5', 'jpg'),
    'My_Photo_1__4x5.jpg'
  );
  assert.equal(
    buildExportFilename('atrium_facade.jpg', '1x1', 'webp'),
    'atrium_facade_1x1.webp'
  );
});
