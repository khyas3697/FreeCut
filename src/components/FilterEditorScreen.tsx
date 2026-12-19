import { useRef, useState } from 'react';
import {
  ArrowLeft,
  Eye,
  Image as ImageIcon,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Video as VideoIcon,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useI18n } from '../lib/i18n';
import type {
  ActiveImageMedia,
  ActiveVideoMedia,
  AdjustValues,
  FilterPreset,
  MediaKind,
} from '../types';
import {
  CINEMA_PRESETS,
  CORE_PRESETS,
  DEFAULT_ADJUST,
  buildCssFilter,
} from '../lib/filters';
import { formatTimecode } from '../lib/mediaExport';
import { SafeImage } from './SafeImage';

interface FilterEditorScreenProps {
  mediaKind: MediaKind;
  imageMedia: ActiveImageMedia;
  videoMedia: ActiveVideoMedia;
  preset: FilterPreset;
  intensity: number;
  adjust: AdjustValues;
  returnLabel: string;
  onChangeMediaKind: (kind: MediaKind) => void;
  onChangePreset: (preset: FilterPreset) => void;
  onChangeIntensity: (value: number) => void;
  onChangeAdjust: (adjust: AdjustValues) => void;
  onReset: () => void;
  onOpenAiStudio?: () => void;
  onBack: () => void;
  onApplyAndSave: () => void;
}

type AdjustKey = keyof AdjustValues;

const ADJUST_PARAMS: { key: AdjustKey; label: string; shortLabel: string }[] = [
  { key: 'brightness', label: 'Brightness', shortLabel: 'Bright' },
  { key: 'contrast', label: 'Contrast', shortLabel: 'Contrast' },
  { key: 'saturation', label: 'Saturation', shortLabel: 'Saturate' },
  { key: 'warmth', label: 'Warmth', shortLabel: 'Warmth' },
];

export function FilterEditorScreen({
  mediaKind,
  imageMedia,
  videoMedia,
  preset,
  intensity,
  adjust,
  returnLabel,
  onChangeMediaKind,
  onChangePreset,
  onChangeIntensity,
  onChangeAdjust,
  onReset,
  onOpenAiStudio,
  onBack,
  onApplyAndSave,
}: FilterEditorScreenProps) {
  const { dir, t } = useI18n();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [activeTab, setActiveTab] = useState<'filters' | 'adjust'>('filters');
  const [activeParam, setActiveParam] = useState<AdjustKey>('brightness');
  const [comparing, setComparing] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);

  const previewSrc = mediaKind === 'video' ? videoMedia.posterUrl : imageMedia.url;
  const activeFilterCss = comparing ? 'none' : buildCssFilter(preset, intensity, adjust);
  const activeParamMeta =
    ADJUST_PARAMS.find((p) => p.key === activeParam) ?? ADJUST_PARAMS[0];
  const activeParamValue = adjust[activeParam];

  const handleTogglePlay = () => {
    const v = videoRef.current;
    if (mediaKind === 'video' && videoMedia.url && v) {
      if (playing) {
        v.pause();
        setPlaying(false);
      } else {
        v.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
      }
    } else {
      setPlaying((prev) => !prev);
    }
  };

  const handleToggleMute = () => {
    setMuted((prev) => {
      if (videoRef.current) videoRef.current.muted = !prev;
      return !prev;
    });
  };

  return (
    <div className="min-h-screen w-full flex flex-col bg-light-surface dark:bg-dark-surface">
      {/* Top App Bar */}
      <header className="w-full max-w-6xl mx-auto flex items-center justify-between gap-3 px-4 sm:px-6 py-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label={t.back}
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface transition-colors duration-150 hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-container-highest shrink-0 cursor-pointer"
          >
            <ArrowLeft className={`w-5 h-5 ${dir === 'rtl' ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
          <div className="flex flex-col min-w-0">
            <span className="font-title text-base font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
              {t.filtersEditorTitle}
            </span>
            <span className="font-mono text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums truncate">
              {preset.name} · {Math.round(intensity * 100)}%
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onOpenAiStudio && (
            <button
              type="button"
              onClick={onOpenAiStudio}
              className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-700 dark:text-amber-300 px-3.5 py-2.5 text-xs font-bold hover:bg-amber-500/25 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{t.openAiAdvisor}</span>
              <span className="text-[10px] opacity-85">{t.proBadge}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onApplyAndSave}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary px-6 py-2.5 text-sm font-semibold transition-opacity duration-150 hover:opacity-90 cursor-pointer whitespace-nowrap"
          >
            <span>{returnLabel}</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 w-full max-w-6xl mx-auto flex flex-col lg:grid lg:grid-cols-[1fr_400px] lg:gap-8 lg:px-6 lg:pb-8 items-stretch">
        {/* Preview Column */}
        <main className="flex-1 flex flex-col items-center justify-center px-4 py-3 lg:p-0 gap-4">
          {/* Photo / Video Mode Switcher matching Edit___Filters.html */}
          <div
            className="inline-flex items-center gap-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-1"
            role="group"
            aria-label="Media type"
          >
            <button
              type="button"
              aria-pressed={mediaKind === 'image'}
              onClick={() => {
                setPlaying(false);
                onChangeMediaKind('image');
              }}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                mediaKind === 'image'
                  ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Photo</span>
            </button>

            <button
              type="button"
              aria-pressed={mediaKind === 'video'}
              onClick={() => onChangeMediaKind('video')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                mediaKind === 'video'
                  ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              <VideoIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Video</span>
            </button>
          </div>

          {/* Preview Frame */}
          <div className="relative w-full max-w-[640px] aspect-[4/3] rounded-3xl bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest overflow-hidden flex items-center justify-center border border-light-outline-variant dark:border-dark-outline-variant">
            {mediaKind === 'video' && videoMedia.url ? (
              <video
                ref={videoRef}
                src={videoMedia.url}
                playsInline
                muted={muted}
                loop
                className="absolute inset-0 w-full h-full object-cover transition-all duration-100"
                style={{
                  filter: activeFilterCss === 'none' ? undefined : activeFilterCss,
                }}
              />
            ) : (
              <SafeImage
                src={previewSrc}
                alt="Media preview with active filter"
                className="absolute inset-0 w-full h-full object-cover transition-all duration-100"
                style={{
                  filter: activeFilterCss === 'none' ? undefined : activeFilterCss,
                }}
              />
            )}

            {/* Top-right Compare & Reset overlay */}
            <div className="absolute top-3 right-3 z-10 flex items-center gap-2">
              <button
                type="button"
                aria-label="Hold to compare original"
                onPointerDown={() => setComparing(true)}
                onPointerUp={() => setComparing(false)}
                onPointerLeave={() => setComparing(false)}
                onPointerCancel={() => setComparing(false)}
                className="inline-flex items-center gap-1.5 rounded-full bg-dark-surface-container/90 text-dark-on-surface border border-dark-outline-variant px-3 py-1.5 text-xs font-medium hover:bg-dark-surface-container-highest transition-colors cursor-pointer whitespace-nowrap"
              >
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{comparing ? 'Original' : 'Compare'}</span>
              </button>

              <button
                type="button"
                onClick={onReset}
                aria-label="Reset filters and adjustments"
                className="inline-flex items-center gap-1.5 rounded-full bg-dark-surface-container/90 text-dark-on-surface border border-dark-outline-variant px-3 py-1.5 text-xs font-medium hover:bg-dark-surface-container-highest transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.reset}</span>
              </button>
            </div>

            {/* Video mode playback center button */}
            {mediaKind === 'video' && (
              <>
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  aria-label={playing ? 'Pause video preview' : 'Play video preview'}
                  className="relative z-10 w-12 h-12 rounded-full bg-dark-surface-container/90 text-dark-on-surface border border-dark-outline-variant flex items-center justify-center transition-transform duration-150 active:scale-95 cursor-pointer"
                >
                  {playing ? (
                    <Pause className="w-5 h-5 fill-current" aria-hidden="true" />
                  ) : (
                    <Play className="w-5 h-5 fill-current ml-0.5" aria-hidden="true" />
                  )}
                </button>

                <div className="absolute bottom-3 left-3 right-3 z-10 flex items-center justify-between">
                  <span className="rounded-full bg-dark-surface-container/90 border border-dark-outline-variant px-3 py-1 font-mono text-xs text-dark-on-surface tabular-nums">
                    {formatTimecode(videoMedia.isSample ? 14.6 : videoMedia.duration)}
                  </span>
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    aria-label={muted ? 'Unmute video audio' : 'Mute video audio'}
                    aria-pressed={muted}
                    className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-dark-surface-container/90 text-dark-on-surface border border-dark-outline-variant cursor-pointer"
                  >
                    {muted ? (
                      <VolumeX className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Volume2 className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </>
            )}
          </div>
        </main>

        {/* Bottom Sheet / Right Inspector Controls */}
        <aside className="rounded-t-[28px] lg:rounded-[28px] bg-light-surface-container dark:bg-dark-surface-container border-t lg:border border-light-outline-variant dark:border-dark-outline-variant px-4 sm:px-5 py-5 flex flex-col gap-5 lg:self-center">
          {/* Filters / Adjust Tabs */}
          <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Edit tools">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'filters'}
              onClick={() => setActiveTab('filters')}
              className={`min-h-[42px] rounded-2xl text-sm font-semibold transition-colors duration-150 cursor-pointer ${
                activeTab === 'filters'
                  ? 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest text-light-on-surface dark:text-dark-on-surface border border-light-primary dark:border-dark-primary'
                  : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant'
              }`}
            >
              Filters
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'adjust'}
              onClick={() => setActiveTab('adjust')}
              className={`min-h-[42px] rounded-2xl text-sm font-semibold transition-colors duration-150 cursor-pointer ${
                activeTab === 'adjust'
                  ? 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest text-light-on-surface dark:text-dark-on-surface border border-light-primary dark:border-dark-primary'
                  : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant'
              }`}
            >
              Adjust
            </button>
          </div>

          {activeTab === 'filters' ? (
            <div className="flex flex-col gap-5">
              {/* Core 5 Presets matching Edit___Filters.html */}
              <div className="flex flex-col gap-2">
                <span className="text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {t.corePack}
                </span>
                <div className="grid grid-cols-5 gap-2" role="group" aria-label="Core filter presets">
                  {CORE_PRESETS.map((item) => {
                    const active = preset.id === item.id;
                    const thumbCss = buildCssFilter(item, 1, DEFAULT_ADJUST);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onChangePreset(item)}
                        className="flex flex-col items-center gap-1.5 cursor-pointer group"
                      >
                        <div
                          className={`w-full aspect-square rounded-2xl overflow-hidden border transition-colors ${
                            active
                              ? 'border-2 border-light-primary dark:border-dark-primary'
                              : 'border-light-outline-variant dark:border-dark-outline-variant group-hover:border-light-outline dark:group-hover:border-dark-outline'
                          }`}
                        >
                          <SafeImage
                            src={previewSrc}
                            alt={item.name}
                            className="w-full h-full object-cover"
                            style={{ filter: thumbCss === 'none' ? undefined : thumbCss }}
                          />
                        </div>
                        <span
                          className={`text-xs font-medium truncate w-full text-center ${
                            active
                              ? 'text-light-primary dark:text-dark-primary'
                              : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                          }`}
                        >
                          {item.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Cinema Pack Presets (from prompt.txt) */}
              <div className="flex flex-col gap-2">
                <span className="text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {t.cinemaPack}
                </span>
                <div className="grid grid-cols-4 gap-2" role="group" aria-label="Cinema filter presets">
                  {CINEMA_PRESETS.map((item) => {
                    const active = preset.id === item.id;
                    const thumbCss = buildCssFilter(item, 1, DEFAULT_ADJUST);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onChangePreset(item)}
                        className="flex flex-col items-center gap-1.5 cursor-pointer group"
                      >
                        <div
                          className={`w-full aspect-[4/3] rounded-2xl overflow-hidden border transition-colors ${
                            active
                              ? 'border-2 border-light-primary dark:border-dark-primary'
                              : 'border-light-outline-variant dark:border-dark-outline-variant group-hover:border-light-outline dark:group-hover:border-dark-outline'
                          }`}
                        >
                          <SafeImage
                            src={previewSrc}
                            alt={item.name}
                            className="w-full h-full object-cover"
                            style={{ filter: thumbCss === 'none' ? undefined : thumbCss }}
                          />
                        </div>
                        <span
                          className={`text-[11px] font-medium truncate w-full text-center ${
                            active
                              ? 'text-light-primary dark:text-dark-primary'
                              : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                          }`}
                        >
                          {item.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Intensity Slider */}
              <label className="w-full flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {t.intensity}
                  </span>
                  <span className="font-mono text-xs text-light-primary dark:text-dark-primary tabular-nums">
                    {Math.round(intensity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={Math.round(intensity * 100)}
                  onChange={(e) => onChangeIntensity(Number(e.target.value) / 100)}
                  className="tv-slider w-full bg-light-surface-container-highest dark:bg-dark-surface-container-highest"
                />
              </label>
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              {/* Adjust Parameter Selector */}
              <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Adjustment parameters">
                {ADJUST_PARAMS.map((param) => {
                  const active = activeParam === param.key;
                  return (
                    <button
                      key={param.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setActiveParam(param.key)}
                      className={`min-h-[40px] rounded-xl text-xs font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                          : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant'
                      }`}
                    >
                      {param.shortLabel}
                    </button>
                  );
                })}
              </div>

              {/* Active Parameter Slider */}
              <label className="w-full flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {activeParamMeta.label}
                  </span>
                  <span className="font-mono text-xs text-light-primary dark:text-dark-primary tabular-nums">
                    {activeParamValue > 0 ? `+${activeParamValue}` : activeParamValue}
                  </span>
                </div>
                <input
                  type="range"
                  min={-50}
                  max={50}
                  step={1}
                  value={activeParamValue}
                  onChange={(e) =>
                    onChangeAdjust({
                      ...adjust,
                      [activeParam]: Number(e.target.value),
                    })
                  }
                  className="tv-slider w-full bg-light-surface-container-highest dark:bg-dark-surface-container-highest"
                />
              </label>

              {/* Quiet numeric summary of all adjustments */}
              <div className="flex items-center justify-between pt-2 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono tabular-nums">
                <span>B {adjust.brightness > 0 ? `+${adjust.brightness}` : adjust.brightness}</span>
                <span>C {adjust.contrast > 0 ? `+${adjust.contrast}` : adjust.contrast}</span>
                <span>S {adjust.saturation > 0 ? `+${adjust.saturation}` : adjust.saturation}</span>
                <span>W {adjust.warmth > 0 ? `+${adjust.warmth}` : adjust.warmth}</span>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
