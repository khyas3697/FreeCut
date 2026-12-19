import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  ArrowLeft,
  FlipHorizontal2,
  FlipVertical2,
  Loader2,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import type {
  ActiveImageMedia,
  AdjustValues,
  AspectRatioKey,
  CropRect,
  FilterPreset,
  ImageOutputFormat,
} from '../types';
import { buildCssFilter } from '../lib/filters';
import {
  buildExportFilename,
  computeCropRectForRatio,
  exportCroppedImage,
  formatExtension,
  getRatioValue,
  snapCropPixels,
} from '../lib/mediaExport';
import { useI18n } from '../lib/i18n';
import { SafeImage } from './SafeImage';

interface ImageEditorScreenProps {
  media: ActiveImageMedia;
  preset: FilterPreset;
  intensity: number;
  adjust: AdjustValues;
  ratio: AspectRatioKey;
  quality: number;
  format: ImageOutputFormat;
  rotation: number;
  flipH: boolean;
  flipV: boolean;
  crop: CropRect;
  onChangeRatio: (r: AspectRatioKey) => void;
  onChangeQuality: (q: number) => void;
  onChangeFormat: (f: ImageOutputFormat) => void;
  onChangeRotation: (rot: number) => void;
  onChangeFlipH: (v: boolean) => void;
  onChangeFlipV: (v: boolean) => void;
  onChangeCrop: (rect: CropRect) => void;
  onReplaceImage: (file: File) => void;
  onOpenFilters: () => void;
  onBack: () => void;
  onExportComplete: (payload: {
    filename: string;
    url: string;
    thumbnail: string;
    beforeBytes: number;
    afterBytes: number;
    beforeMeta: string;
    afterMeta: string;
    mimeType: string;
  }) => void;
}

type DragMode = 'move' | 'nw' | 'ne' | 'sw' | 'se';

const RATIOS: { key: AspectRatioKey; label: string }[] = [
  { key: 'free', label: 'Free' },
  { key: '1:1', label: '1:1' },
  { key: '4:5', label: '4:5' },
  { key: '9:16', label: '9:16' },
  { key: '16:9', label: '16:9' },
];

const FORMATS: { key: ImageOutputFormat; label: string }[] = [
  { key: 'image/jpeg', label: 'JPG' },
  { key: 'image/webp', label: 'WebP' },
  { key: 'image/png', label: 'PNG' },
];

export function ImageEditorScreen({
  media,
  preset,
  intensity,
  adjust,
  ratio,
  quality,
  format,
  rotation,
  flipH,
  flipV,
  crop,
  onChangeRatio,
  onChangeQuality,
  onChangeFormat,
  onChangeRotation,
  onChangeFlipH,
  onChangeFlipV,
  onChangeCrop,
  onReplaceImage,
  onOpenFilters,
  onBack,
  onExportComplete,
}: ImageEditorScreenProps) {
  const { dir, t } = useI18n();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const [exporting, setExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const dragRef = useRef<{
    mode: DragMode;
    startX: number;
    startY: number;
    initial: CropRect;
  } | null>(null);

  // Compute live pixel dimensions readout based on rotation and crop rect
  const normRot = ((rotation % 360) + 360) % 360;
  const swapped = normRot === 90 || normRot === 270;
  const effW = swapped ? media.height : media.width;
  const effH = swapped ? media.width : media.height;
  const effAspect = effW / Math.max(1, effH);

  const lockedRatio = getRatioValue(ratio);
  const { cw: outW, ch: outH } = snapCropPixels(effW, effH, crop, lockedRatio);

  const [stageAspect, setStageAspect] = useState(effAspect);

  useEffect(() => {
    setStageAspect(effAspect);
  }, [effAspect]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 0 && rect.height > 0) {
        setStageAspect(rect.width / rect.height);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const handleRatioSelect = (next: AspectRatioKey) => {
    onChangeRatio(next);
    onChangeCrop(computeCropRectForRatio(next, effAspect));
  };

  const handleRotate = (delta: number) => {
    const nextRot = rotation + delta;
    onChangeRotation(nextRot);
    const nextNorm = ((nextRot % 360) + 360) % 360;
    const nextSwapped = nextNorm === 90 || nextNorm === 270;
    const nextEffAspect =
      (nextSwapped ? media.height : media.width) /
      Math.max(1, nextSwapped ? media.width : media.height);
    onChangeCrop(computeCropRectForRatio(ratio, nextEffAspect));
  };

  const cssFilter = buildCssFilter(preset, intensity, adjust);

  // Interactive pointer drag & resize handlers for crop box
  const beginDrag = (mode: DragMode) => (e: ReactPointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    dragRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      initial: { ...crop },
    };
  };

  const handlePointerMove = (e: ReactPointerEvent) => {
    const active = dragRef.current;
    const stage = stageRef.current;
    if (!active || !stage) return;

    const rect = stage.getBoundingClientRect();
    const dx = (e.clientX - active.startX) / rect.width;
    const dy = (e.clientY - active.startY) / rect.height;
    const init = active.initial;
    const minSize = 0.2;

    if (active.mode === 'move') {
      const x = Math.max(0, Math.min(1 - init.w, init.x + dx));
      const y = Math.max(0, Math.min(1 - init.h, init.y + dy));
      onChangeCrop({ ...init, x, y });
      return;
    }

    let { x, y, w, h } = init;

    if (active.mode === 'se') {
      w = Math.max(minSize, Math.min(1 - x, init.w + dx));
      h = lockedRatio
        ? (w * stageAspect) / lockedRatio
        : Math.max(minSize, Math.min(1 - y, init.h + dy));
      if (y + h > 1) {
        h = 1 - y;
        if (lockedRatio) w = (h * lockedRatio) / stageAspect;
      }
    } else if (active.mode === 'sw') {
      const nextW = Math.max(minSize, Math.min(init.x + init.w, init.w - dx));
      x = init.x + init.w - nextW;
      w = nextW;
      h = lockedRatio
        ? (w * stageAspect) / lockedRatio
        : Math.max(minSize, Math.min(1 - y, init.h + dy));
      if (y + h > 1) {
        h = 1 - y;
        if (lockedRatio) {
          w = (h * lockedRatio) / stageAspect;
          x = init.x + init.w - w;
        }
      }
    } else if (active.mode === 'ne') {
      w = Math.max(minSize, Math.min(1 - x, init.w + dx));
      const nextH = lockedRatio
        ? (w * stageAspect) / lockedRatio
        : Math.max(minSize, Math.min(init.y + init.h, init.h - dy));
      h = Math.min(init.y + init.h, nextH);
      if (lockedRatio) w = (h * lockedRatio) / stageAspect;
      y = init.y + init.h - h;
    } else if (active.mode === 'nw') {
      const nextW = Math.max(minSize, Math.min(init.x + init.w, init.w - dx));
      const nextH = lockedRatio
        ? (nextW * stageAspect) / lockedRatio
        : Math.max(minSize, Math.min(init.y + init.h, init.h - dy));
      h = Math.min(init.y + init.h, nextH);
      w = lockedRatio ? (h * lockedRatio) / stageAspect : nextW;
      x = init.x + init.w - w;
      y = init.y + init.h - h;
    }

    onChangeCrop({
      x: Math.max(0, x),
      y: Math.max(0, y),
      w: Math.max(minSize, Math.min(1 - Math.max(0, x), w)),
      h: Math.max(minSize, Math.min(1 - Math.max(0, y), h)),
    });
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  const handleSave = async () => {
    setErrorMsg(null);
    setExporting(true);
    try {
      const result = await exportCroppedImage({
        src: media.url,
        crop,
        rotationDeg: rotation,
        flipH,
        flipV,
        quality,
        format,
        preset,
        intensity,
        adjust,
        lockedRatio,
        naturalFallback: { width: media.width, height: media.height },
      });

      const suffix = ratio === 'free' ? 'crop' : ratio.replace(':', 'x');
      const filename = buildExportFilename(media.filename, suffix, formatExtension(format));

      onExportComplete({
        filename,
        url: result.url,
        thumbnail: result.thumbnailDataUrl,
        beforeBytes: media.bytes,
        afterBytes: result.bytes,
        beforeMeta: `${media.width} × ${media.height}`,
        afterMeta: `${result.width} × ${result.height}`,
        mimeType: result.mimeType,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col bg-light-surface dark:bg-dark-surface">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            onReplaceImage(f);
          }
          e.target.value = '';
        }}
      />

      {/* Top App Bar */}
      <header className="w-full max-w-6xl mx-auto flex items-center justify-between gap-4 px-4 sm:px-6 py-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label={t.backHome}
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface transition-colors duration-150 hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-container-highest shrink-0 cursor-pointer"
          >
            <ArrowLeft className={`w-5 h-5 ${dir === 'rtl' ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
          <div className="flex flex-col min-w-0">
            <span className="font-title text-base font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
              {t.imageEditorTitle}
            </span>
            <span className="font-mono text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums truncate">
              {outW} × {outH}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label={t.replace}
            className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface text-xs font-medium hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-container-highest transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            <span>{t.replace}</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={exporting}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary px-6 py-2.5 text-sm font-semibold transition-opacity duration-150 hover:opacity-90 disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {exporting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            <span>{exporting ? '…' : t.save}</span>
          </button>
        </div>
      </header>

      {/* Responsive Workspace: Stacked on mobile, side-by-side canvas + inspector on desktop */}
      <div className="flex-1 w-full max-w-6xl mx-auto flex flex-col lg:grid lg:grid-cols-[1fr_360px] lg:gap-8 lg:px-6 lg:pb-8 items-stretch">
        {/* Central Image Canvas */}
        <main className="flex-1 flex items-center justify-center px-4 py-3 lg:p-0 min-h-[360px]">
          <div
            ref={stageRef}
            onPointerMove={handlePointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            style={{ aspectRatio: `${effW} / ${effH}` }}
            className="relative w-full max-w-[480px] lg:max-w-[560px] max-h-[58vh] lg:max-h-[72vh] rounded-3xl bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant select-none touch-none"
          >
            <SafeImage
              src={media.url}
              alt={media.filename}
              className="absolute left-1/2 top-1/2 max-w-none max-h-none object-cover transition-transform duration-200 ease-out"
              style={{
                width: swapped ? `${(effH / effW) * 100}%` : '100%',
                height: swapped ? `${(effW / effH) * 100}%` : '100%',
                transform: `translate(-50%, -50%) rotate(${rotation}deg) scale(${flipH ? -1 : 1}, ${flipV ? -1 : 1})`,
                filter: cssFilter === 'none' ? undefined : cssFilter,
              }}
            />

            {/* Interactive Crop Box with outer cutout dim mask */}
            <div
              onPointerDown={beginDrag('move')}
              className="absolute z-10 border-2 border-light-primary dark:border-dark-primary cursor-move"
              style={{
                left: `${crop.x * 100}%`,
                top: `${crop.y * 100}%`,
                width: `${crop.w * 100}%`,
                height: `${crop.h * 100}%`,
                boxShadow: '0 0 0 9999px rgba(12, 14, 22, 0.56)',
              }}
            >
              {/* Rule-of-thirds grid */}
              <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none">
                <div className="border-r border-b border-white/25" />
                <div className="border-r border-b border-white/25" />
                <div className="border-b border-white/25" />
                <div className="border-r border-b border-white/25" />
                <div className="border-r border-b border-white/25" />
                <div className="border-b border-white/25" />
                <div className="border-r border-white/25" />
                <div className="border-r border-white/25" />
                <div />
              </div>

              {/* Draggable Corner Crop Handles */}
              <button
                type="button"
                aria-label="Resize crop top left"
                onPointerDown={beginDrag('nw')}
                className="absolute -top-2 -left-2 w-7 h-7 cursor-nwse-resize flex items-start justify-start p-0.5"
              >
                <span className="w-4 h-4 rounded-xs border-t-4 border-l-4 border-dark-primary block" />
              </button>
              <button
                type="button"
                aria-label="Resize crop top right"
                onPointerDown={beginDrag('ne')}
                className="absolute -top-2 -right-2 w-7 h-7 cursor-nesw-resize flex items-start justify-end p-0.5"
              >
                <span className="w-4 h-4 rounded-xs border-t-4 border-r-4 border-dark-primary block" />
              </button>
              <button
                type="button"
                aria-label="Resize crop bottom left"
                onPointerDown={beginDrag('sw')}
                className="absolute -bottom-2 -left-2 w-7 h-7 cursor-nesw-resize flex items-end justify-start p-0.5"
              >
                <span className="w-4 h-4 rounded-xs border-b-4 border-l-4 border-dark-primary block" />
              </button>
              <button
                type="button"
                aria-label="Resize crop bottom right"
                onPointerDown={beginDrag('se')}
                className="absolute -bottom-2 -right-2 w-7 h-7 cursor-nwse-resize flex items-end justify-end p-0.5"
              >
                <span className="w-4 h-4 rounded-xs border-b-4 border-r-4 border-dark-primary block" />
              </button>
            </div>
          </div>
        </main>

        {/* Bottom Sheet / Right Inspector Controls */}
        <aside className="rounded-t-[28px] lg:rounded-[28px] bg-light-surface-container dark:bg-dark-surface-container border-t lg:border border-light-outline-variant dark:border-dark-outline-variant px-4 sm:px-5 py-5 flex flex-col gap-5 lg:self-center">
          {/* Aspect Ratios */}
          <div className="flex flex-col gap-2.5">
            <span className="text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Aspect Ratio
            </span>
            <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Aspect ratios">
              {RATIOS.map((r) => {
                const active = ratio === r.key;
                return (
                  <button
                    key={r.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleRatioSelect(r.key)}
                    className={`min-h-[42px] inline-flex items-center justify-center rounded-2xl font-mono text-xs transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-medium'
                        : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    }`}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Rotate & Flip Icons */}
          <div className="flex items-center justify-around gap-2 py-1">
            <button
              type="button"
              onClick={() => handleRotate(-90)}
              aria-label="Rotate left 90 degrees"
              className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface transition-colors duration-150 hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-container-highest cursor-pointer"
            >
              <RotateCcw className="w-5 h-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => handleRotate(90)}
              aria-label="Rotate right 90 degrees"
              className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface transition-colors duration-150 hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-container-highest cursor-pointer"
            >
              <RotateCw className="w-5 h-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onChangeFlipH(!flipH)}
              aria-label="Flip horizontal"
              aria-pressed={flipH}
              className={`inline-flex items-center justify-center w-11 h-11 rounded-full transition-colors duration-150 cursor-pointer ${
                flipH
                  ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                  : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-container-highest'
              }`}
            >
              <FlipHorizontal2 className="w-5 h-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onChangeFlipV(!flipV)}
              aria-label="Flip vertical"
              aria-pressed={flipV}
              className={`inline-flex items-center justify-center w-11 h-11 rounded-full transition-colors duration-150 cursor-pointer ${
                flipV
                  ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                  : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-container-highest'
              }`}
            >
              <FlipVertical2 className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {/* Quality Slider */}
          <label className="w-full flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Quality
              </span>
              <span className="font-mono text-xs text-light-primary dark:text-dark-primary tabular-nums">
                {format === 'image/png' ? 'Lossless' : `${quality}%`}
              </span>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              step={1}
              value={quality}
              disabled={format === 'image/png'}
              onChange={(e) => onChangeQuality(Number(e.target.value))}
              className="tv-slider w-full bg-light-surface-container-highest dark:bg-dark-surface-container-highest disabled:opacity-40"
            />
          </label>

          {/* Output Format Segmented Control */}
          <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Output format">
            {FORMATS.map((f) => {
              const active = format === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChangeFormat(f.key)}
                  className={`min-h-[38px] rounded-xl font-mono text-xs transition-colors duration-150 cursor-pointer ${
                    active
                      ? 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest text-light-on-surface dark:text-dark-on-surface border border-light-primary dark:border-dark-primary'
                      : 'bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          {/* Open Edit & Filters */}
          <button
            type="button"
            onClick={onOpenFilters}
            className="w-full min-h-[46px] rounded-2xl bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant px-4 flex items-center justify-between gap-3 text-sm font-medium text-light-on-surface dark:text-dark-on-surface transition-colors duration-150 hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-container-highest cursor-pointer"
          >
            <span className="flex items-center gap-2.5 whitespace-nowrap">
              <SlidersHorizontal className="w-4 h-4 text-light-primary dark:text-dark-primary" aria-hidden="true" />
              <span>Edit &amp; Filters</span>
            </span>
            <span className="font-mono text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums whitespace-nowrap">
              {preset.name} · {Math.round(intensity * 100)}%
            </span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="sm:hidden w-full min-h-[42px] rounded-full text-xs font-medium text-light-primary dark:text-dark-primary flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Replace image</span>
          </button>

          {errorMsg && (
            <p className="text-xs text-light-error dark:text-dark-error text-center">
              {errorMsg}
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
