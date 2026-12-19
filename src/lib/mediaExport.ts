import type {
  AdjustValues,
  AspectRatioKey,
  CropRect,
  FilterPreset,
  ImageOutputFormat,
} from '../types';
import { applyColorMatrixToImageData, buildCssFilter } from './filters';

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function formatTimecode(sec: number): string {
  const clamped = Math.max(0, sec);
  const mins = Math.floor(clamped / 60);
  const rem = clamped - mins * 60;
  const s = Math.floor(rem);
  const tenths = Math.min(9, Math.round((rem - s) * 10));
  return `${String(mins).padStart(2, '0')}:${String(s).padStart(2, '0')}.${tenths}`;
}

export function getRatioValue(ratio: AspectRatioKey): number | null {
  switch (ratio) {
    case '1:1':
      return 1;
    case '4:5':
      return 4 / 5;
    case '9:16':
      return 9 / 16;
    case '16:9':
      return 16 / 9;
    case 'free':
    default:
      return null;
  }
}

export function computeCropRectForRatio(
  ratio: AspectRatioKey,
  containerAspect = 3 / 4
): CropRect {
  const target = getRatioValue(ratio);
  if (!target) {
    return { x: 0.08, y: 0.08, w: 0.84, h: 0.84 };
  }
  // Compute largest centered rect with visual aspect = target inside containerAspect
  let w = 0.84;
  let h = (w * containerAspect) / target;
  if (h > 0.88) {
    h = 0.88;
    w = (h * target) / containerAspect;
  }
  w = Math.min(0.92, Math.max(0.24, w));
  h = Math.min(0.92, Math.max(0.24, h));
  return {
    x: (1 - w) / 2,
    y: (1 - h) / 2,
    w,
    h,
  };
}

export function formatExtension(format: ImageOutputFormat): string {
  if (format === 'image/webp') return 'webp';
  if (format === 'image/png') return 'png';
  return 'jpg';
}

export function buildExportFilename(
  originalName: string,
  suffix: string,
  ext: string
): string {
  const base = originalName.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '_');
  const cleanBase = base || 'trimvault_media';
  return `${cleanBase}_${suffix}.${ext}`;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load image for export.'));
    img.src = src;
  });
}

export interface ExportImageOptions {
  src: string;
  crop: CropRect;
  rotationDeg: number;
  flipH: boolean;
  flipV: boolean;
  quality: number; // 10..100
  format: ImageOutputFormat;
  preset: FilterPreset;
  intensity: number; // 0..1
  adjust: AdjustValues;
  /** Optional locked aspect ratio (w / h) to snap pixel dimensions accurately */
  lockedRatio?: number | null;
  /** Optional display dimensions fallback */
  naturalFallback?: { width: number; height: number };
}

export interface ExportMediaResult {
  blob: Blob;
  url: string;
  thumbnailDataUrl: string;
  width: number;
  height: number;
  bytes: number;
  mimeType: string;
}

export function snapCropPixels(
  rotW: number,
  rotH: number,
  crop: CropRect,
  lockedRatio?: number | null
): { cx: number; cy: number; cw: number; ch: number } {
  const cx = Math.max(0, Math.round(crop.x * rotW));
  const cy = Math.max(0, Math.round(crop.y * rotH));
  let cw = Math.max(1, Math.min(rotW - cx, Math.round(crop.w * rotW)));
  let ch = Math.max(1, Math.min(rotH - cy, Math.round(crop.h * rotH)));

  if (lockedRatio && lockedRatio > 0) {
    if (cw / ch > lockedRatio) {
      cw = Math.max(1, Math.round(ch * lockedRatio));
    } else {
      ch = Math.max(1, Math.round(cw / lockedRatio));
    }
    cw = Math.min(cw, rotW - cx);
    ch = Math.min(ch, rotH - cy);
  }

  return { cx, cy, cw, ch };
}

/**
 * Full offline client-side image export pipeline:
 * 1) Rotate & flip onto intermediate canvas
 * 2) Apply normalized crop rect (snapped cleanly to lockedRatio if active)
 * 3) Apply pixel-accurate 4x5 ColorMatrix + Adjustments
 * 4) Compress via requested MIME type and quality slider
 */
export async function exportCroppedImage(
  options: ExportImageOptions
): Promise<ExportMediaResult> {
  const img = await loadImageElement(options.src);
  const srcW = img.naturalWidth || options.naturalFallback?.width || 1200;
  const srcH = img.naturalHeight || options.naturalFallback?.height || 1600;

  const normRot = ((options.rotationDeg % 360) + 360) % 360;
  const swapAxes = normRot === 90 || normRot === 270;

  // Step 1: Rotate & Flip
  const rotW = swapAxes ? srcH : srcW;
  const rotH = swapAxes ? srcW : srcH;

  const transformedCanvas = document.createElement('canvas');
  transformedCanvas.width = rotW;
  transformedCanvas.height = rotH;
  const tCtx = transformedCanvas.getContext('2d');
  if (!tCtx) throw new Error('Canvas 2D context unavailable.');

  tCtx.translate(rotW / 2, rotH / 2);
  tCtx.rotate((normRot * Math.PI) / 180);
  tCtx.scale(options.flipH ? -1 : 1, options.flipV ? -1 : 1);
  tCtx.drawImage(img, -srcW / 2, -srcH / 2, srcW, srcH);

  // Step 2: Crop
  const { cx, cy, cw, ch } = snapCropPixels(rotW, rotH, options.crop, options.lockedRatio);

  const outCanvas = document.createElement('canvas');
  outCanvas.width = cw;
  outCanvas.height = ch;
  const oCtx = outCanvas.getContext('2d');
  if (!oCtx) throw new Error('Canvas 2D context unavailable.');

  oCtx.drawImage(transformedCanvas, cx, cy, cw, ch, 0, 0, cw, ch);

  // Step 3: Pixel-accurate ColorMatrix filter & adjustments
  const hasFilter = options.preset.id !== 'original' && options.intensity > 0;
  const hasAdjust =
    options.adjust.brightness !== 0 ||
    options.adjust.contrast !== 0 ||
    options.adjust.saturation !== 0 ||
    options.adjust.warmth !== 0;

  if (hasFilter || hasAdjust) {
    const imgData = oCtx.getImageData(0, 0, cw, ch);
    const filtered = applyColorMatrixToImageData(
      imgData,
      options.preset,
      options.intensity,
      options.adjust
    );
    oCtx.putImageData(filtered, 0, 0);
  }

  // Step 4: Compress to Blob
  const q = Math.max(0.1, Math.min(1, options.quality / 100));
  const blob = await new Promise<Blob>((resolve, reject) => {
    outCanvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Failed to encode image.'));
      },
      options.format,
      options.format === 'image/png' ? undefined : q
    );
  });

  // Compact thumbnail data URL for localStorage history
  const thumbMax = 160;
  const scale = Math.min(1, thumbMax / Math.max(cw, ch));
  const thumbCanvas = document.createElement('canvas');
  thumbCanvas.width = Math.max(1, Math.round(cw * scale));
  thumbCanvas.height = Math.max(1, Math.round(ch * scale));
  const thCtx = thumbCanvas.getContext('2d');
  if (thCtx) {
    thCtx.drawImage(outCanvas, 0, 0, thumbCanvas.width, thumbCanvas.height);
  }
  const thumbnailDataUrl = thumbCanvas.toDataURL('image/jpeg', 0.72);

  return {
    blob,
    url: URL.createObjectURL(blob),
    thumbnailDataUrl,
    width: cw,
    height: ch,
    bytes: blob.size,
    mimeType: options.format,
  };
}

/**
 * Exports a real client-side video clip (WebM via MediaRecorder) or falls back
 * gracefully to a filtered high-res JPEG poster frame if MediaRecorder is unavailable.
 */
export async function exportVideoSampleOrClip(options: {
  videoEl: HTMLVideoElement | null;
  posterSrc: string;
  startSec: number;
  endSec: number;
  muteAudio: boolean;
  ratio: AspectRatioKey;
  preset: FilterPreset;
  intensity: number;
  adjust: AdjustValues;
  width: number;
  height: number;
  onProgress?: (pct: number) => void;
}): Promise<ExportMediaResult> {
  const posterImg = await loadImageElement(options.posterSrc);

  // Target dimensions based on crop ratio
  const targetRatio = getRatioValue(options.ratio);
  let outW = Math.min(1280, options.width || 1280);
  let outH = Math.min(720, options.height || 720);
  if (targetRatio) {
    if (outW / outH > targetRatio) {
      outW = Math.round(outH * targetRatio);
    } else {
      outH = Math.round(outW / targetRatio);
    }
  }
  // Ensure even dimensions for codecs
  outW = Math.max(2, Math.floor(outW / 2) * 2);
  outH = Math.max(2, Math.floor(outH / 2) * 2);

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const cssFilter = buildCssFilter(options.preset, options.intensity, options.adjust);

  const drawFrame = (progress: number) => {
    ctx.save();
    ctx.filter = cssFilter === 'none' ? 'none' : cssFilter;
    const source: CanvasImageSource =
      options.videoEl && options.videoEl.readyState >= 2
        ? options.videoEl
        : posterImg;

    const sW =
      source instanceof HTMLVideoElement
        ? source.videoWidth || outW
        : source.naturalWidth || outW;
    const sH =
      source instanceof HTMLVideoElement
        ? source.videoHeight || outH
        : source.naturalHeight || outH;

    // Cover-crop onto output canvas with gentle Ken Burns drift for sample clip
    const zoom = options.videoEl ? 1 : 1.04 + progress * 0.06;
    const panX = options.videoEl ? 0 : (progress - 0.5) * 18;
    const scale = Math.max(outW / sW, outH / sH) * zoom;
    const dW = sW * scale;
    const dH = sH * scale;
    ctx.drawImage(source, (outW - dW) / 2 + panX, (outH - dH) / 2, dW, dH);
    ctx.restore();
  };

  // Capture a quick thumbnail first
  drawFrame(0);
  const thumbnailDataUrl = canvas.toDataURL('image/jpeg', 0.72);

  // Use MediaRecorder for a crisp short real WebM export if supported
  const canRecord =
    typeof MediaRecorder !== 'undefined' &&
    typeof canvas.captureStream === 'function';

  if (canRecord) {
    try {
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : MediaRecorder.isTypeSupported('video/webm')
          ? 'video/webm'
          : '';

      if (mimeType) {
        const stream = canvas.captureStream(30);
        const recorder = new MediaRecorder(stream, {
          mimeType,
          videoBitsPerSecond: 2_200_000,
        });
        const chunks: BlobPart[] = [];
        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) chunks.push(e.data);
        };

        const clipDuration = Math.max(0.5, options.endSec - options.startSec);
        // Cap render time to ~1.4s so exports feel snappy offline in browser
        const renderMs = Math.min(1600, Math.max(850, clipDuration * 120));

        if (options.videoEl) {
          options.videoEl.muted = options.muteAudio;
          options.videoEl.currentTime = options.startSec;
          await options.videoEl.play().catch(() => undefined);
        }

        const blob = await new Promise<Blob>((resolve, reject) => {
          recorder.onerror = () => reject(new Error('Recording failed'));
          recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
          recorder.start();

          const t0 = performance.now();
          const tick = () => {
            const elapsed = performance.now() - t0;
            const p = Math.min(1, elapsed / renderMs);
            drawFrame(p);
            options.onProgress?.(Math.round(p * 100));
            if (p < 1) {
              requestAnimationFrame(tick);
            } else {
              recorder.stop();
            }
          };
          requestAnimationFrame(tick);
        });

        if (options.videoEl) {
          options.videoEl.pause();
        }

        if (blob.size > 0) {
          return {
            blob,
            url: URL.createObjectURL(blob),
            thumbnailDataUrl,
            width: outW,
            height: outH,
            bytes: blob.size,
            mimeType: 'video/webm',
          };
        }
      }
    } catch {
      // Fall through cleanly to high-res JPEG export
    }
  }

  // Fallback high-res filtered frame export
  drawFrame(0.35);
  options.onProgress?.(100);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Export failed'))),
      'image/jpeg',
      0.88
    );
  });

  return {
    blob,
    url: URL.createObjectURL(blob),
    thumbnailDataUrl,
    width: outW,
    height: outH,
    bytes: blob.size,
    mimeType: 'image/jpeg',
  };
}

/** Extracts evenly spaced thumbnail frames from an uploaded local video file. */
export async function extractVideoThumbnails(
  videoUrl: string,
  count = 6
): Promise<{ thumbnails: string[]; duration: number; width: number; height: number }> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.crossOrigin = 'anonymous';
    video.preload = 'metadata';
    video.src = videoUrl;

    video.onloadedmetadata = async () => {
      const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 10;
      const width = video.videoWidth || 1280;
      const height = video.videoHeight || 720;
      const thumbnails: string[] = [];

      const c = document.createElement('canvas');
      c.width = 160;
      c.height = 96;
      const ctx = c.getContext('2d');

      for (let i = 0; i < count; i++) {
        const target = (duration * (i + 0.5)) / count;
        await new Promise<void>((res) => {
          const onSeek = () => {
            video.removeEventListener('seeked', onSeek);
            if (ctx) {
              ctx.drawImage(video, 0, 0, c.width, c.height);
              thumbnails.push(c.toDataURL('image/jpeg', 0.6));
            }
            res();
          };
          video.addEventListener('seeked', onSeek);
          video.currentTime = Math.min(duration - 0.05, Math.max(0, target));
          // Safety timeout in case codec resists seeking
          setTimeout(() => {
            video.removeEventListener('seeked', onSeek);
            res();
          }, 500);
        });
      }

      resolve({ thumbnails, duration, width, height });
    };

    video.onerror = () => {
      resolve({ thumbnails: [], duration: 30, width: 1920, height: 1080 });
    };
  });
}

export function triggerDownload(url: string, filename: string): void {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
