import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Loader2,
  Pause,
  Play,
  SlidersHorizontal,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  ActiveVideoMedia,
  AdjustValues,
  AspectRatioKey,
  FilterPreset,
} from '../types';
import { buildCssFilter } from '../lib/filters';
import {
  buildExportFilename,
  exportVideoSampleOrClip,
  extractVideoThumbnails,
  formatTimecode,
} from '../lib/mediaExport';
import { useI18n } from '../lib/i18n';
import { SafeImage } from './SafeImage';

interface VideoEditorScreenProps {
  media: ActiveVideoMedia;
  preset: FilterPreset;
  intensity: number;
  adjust: AdjustValues;
  ratio: AspectRatioKey;
  trimStart: number;
  trimEnd: number;
  muted: boolean;
  onChangeRatio: (r: AspectRatioKey) => void;
  onChangeTrimStart: (sec: number) => void;
  onChangeTrimEnd: (sec: number) => void;
  onChangeMuted: (m: boolean) => void;
  onReplaceVideo: (file: File) => void;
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

const RATIOS: { key: AspectRatioKey; label: string; frameClass: string }[] = [
  { key: '16:9', label: '16:9', frameClass: 'w-5/6 aspect-video' },
  { key: 'free', label: 'Free', frameClass: 'w-11/12 aspect-[4/3]' },
  { key: '1:1', label: '1:1', frameClass: 'h-5/6 aspect-square' },
  { key: '4:5', label: '4:5', frameClass: 'h-5/6 aspect-[4/5]' },
  { key: '9:16', label: '9:16', frameClass: 'h-5/6 aspect-[9/16]' },
];

export function VideoEditorScreen({
  media,
  preset,
  intensity,
  adjust,
  ratio,
  trimStart,
  trimEnd,
  muted,
  onChangeRatio,
  onChangeTrimStart,
  onChangeTrimEnd,
  onChangeMuted,
  onReplaceVideo,
  onOpenFilters,
  onBack,
  onExportComplete,
}: VideoEditorScreenProps) {
  const { dir, t } = useI18n();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const [playing, setPlaying] = useState(false);
  const [playhead, setPlayhead] = useState(trimStart);
  const [filmstrip, setFilmstrip] = useState<string[]>([]);
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const duration = Math.max(1, media.duration);

  // Extract thumbnails when a real user video loads
  useEffect(() => {
    setPlayhead(trimStart);
    if (media.isSample || !media.url) {
      setFilmstrip([]);
      return;
    }
    extractVideoThumbnails(media.url, 6).then(({ thumbnails }) => {
      if (thumbnails.length > 0) setFilmstrip(thumbnails);
    });
  }, [media.url, media.isSample]);

  // Simulated playhead drift when using the sample dusk bridge scene
  useEffect(() => {
    if (!playing || media.url) return;
    const id = window.setInterval(() => {
      setPlayhead((prev) => {
        const next = prev + 0.1;
        return next >= trimEnd ? trimStart : next;
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [playing, media.url, trimStart, trimEnd]);

  // Sync real <video> mute state
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = muted;
    }
  }, [muted]);

  const togglePlay = () => {
    const v = videoRef.current;
    if (media.url && v) {
      if (playing) {
        v.pause();
        setPlaying(false);
      } else {
        if (v.currentTime < trimStart || v.currentTime >= trimEnd) {
          v.currentTime = trimStart;
        }
        v.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
      }
    } else {
      setPlaying((prev) => !prev);
    }
  };

  const handleStartChange = (nextStart: number) => {
    const clamped = Math.max(0, Math.min(trimEnd - 1, nextStart));
    onChangeTrimStart(clamped);
    setPlayhead(clamped);
    if (videoRef.current && media.url) {
      videoRef.current.currentTime = clamped;
    }
  };

  const handleEndChange = (nextEnd: number) => {
    const clamped = Math.min(duration, Math.max(trimStart + 1, nextEnd));
    onChangeTrimEnd(clamped);
  };

  const handleExport = async () => {
    setErrorMsg(null);
    setExporting(true);
    setProgress(0);
    try {
      const result = await exportVideoSampleOrClip({
        videoEl: videoRef.current,
        posterSrc: media.posterUrl,
        startSec: trimStart,
        endSec: trimEnd,
        muteAudio: muted,
        ratio,
        preset,
        intensity,
        adjust,
        width: media.width,
        height: media.height,
        onProgress: setProgress,
      });

      const clipDur = Math.max(0.5, trimEnd - trimStart);
      const ext = result.mimeType.includes('webm') ? 'webm' : 'jpg';
      const filename = buildExportFilename(media.filename, 'trim', ext);

      // For the built-in sample clip, report realistic proportional bitrate estimate vs 41 MB source
      const ratioFactor = Math.max(0.08, clipDur / duration);
      const reportedAfterBytes = media.isSample
        ? Math.round(media.bytes * ratioFactor * (muted ? 0.84 : 0.92))
        : result.bytes;

      onExportComplete({
        filename,
        url: result.url,
        thumbnail: result.thumbnailDataUrl,
        beforeBytes: media.bytes,
        afterBytes: reportedAfterBytes,
        beforeMeta: formatTimecode(duration),
        afterMeta: formatTimecode(clipDur),
        mimeType: result.mimeType,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setExporting(false);
    }
  };

  const cssFilter = buildCssFilter(preset, intensity, adjust);
  const clipDuration = Math.max(0, trimEnd - trimStart);
  const startPct = (trimStart / duration) * 100;
  const rightPct = (1 - trimEnd / duration) * 100;
  const playheadPct = Math.max(0, Math.min(100, (playhead / duration) * 100));
  const activeRatioObj = RATIOS.find((r) => r.key === ratio) ?? RATIOS[0];

  const sampleMotionProgress = (playhead - trimStart) / Math.max(1, clipDuration);
  const stripImages =
    filmstrip.length > 0 ? filmstrip : Array.from({ length: 6 }, () => media.posterUrl);

  return (
    <div className="min-h-screen w-full flex flex-col bg-light-surface dark:bg-dark-surface">
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            setPlaying(false);
            onReplaceVideo(f);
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
              {t.videoEditorTitle}
            </span>
            <span className="font-mono text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums truncate">
              {media.width} × {media.height} · {media.fps} fps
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
            onClick={handleExport}
            disabled={exporting}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary px-6 py-2.5 text-sm font-semibold transition-opacity duration-150 hover:opacity-90 disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {exporting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            <span>{exporting ? `${progress}%` : 'Export'}</span>
          </button>
        </div>
      </header>

      {/* Main Layout */}
      <div className="flex-1 w-full max-w-6xl mx-auto flex flex-col lg:grid lg:grid-cols-[1fr_360px] lg:gap-8 lg:px-6 lg:pb-8 items-stretch">
        {/* Video Preview with Crop Overlay */}
        <main className="flex-1 flex flex-col items-center justify-center px-4 py-3 lg:p-0 gap-3">
          <div className="relative w-full max-w-[680px] aspect-[4/3] lg:aspect-[16/10] rounded-3xl bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest overflow-hidden flex items-center justify-center border border-light-outline-variant dark:border-dark-outline-variant">
            {media.url ? (
              <video
                ref={videoRef}
                src={media.url}
                playsInline
                muted={muted}
                onTimeUpdate={(e) => {
                  const t = e.currentTarget.currentTime;
                  setPlayhead(t);
                  if (t >= trimEnd) {
                    e.currentTarget.currentTime = trimStart;
                  }
                }}
                onEnded={() => setPlaying(false)}
                className="absolute inset-0 w-full h-full object-cover"
                style={{ filter: cssFilter === 'none' ? undefined : cssFilter }}
              />
            ) : (
              <SafeImage
                src={media.posterUrl}
                alt={media.filename}
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-150 ease-linear"
                style={{
                  filter: cssFilter === 'none' ? undefined : cssFilter,
                  transform: playing
                    ? `scale(${(1.03 + sampleMotionProgress * 0.08).toFixed(3)}) translateX(${((sampleMotionProgress - 0.5) * -14).toFixed(1)}px)`
                    : 'scale(1)',
                }}
              />
            )}

            {/* Outer dim mask */}
            <div className="absolute inset-0 bg-dark-surface-container-lowest/45 pointer-events-none" />

            {/* Crop Overlay Frame */}
            <div
              className={`relative z-10 ${activeRatioObj.frameClass} max-w-[92%] max-h-[86%] border-2 border-light-primary dark:border-dark-primary flex items-center justify-center transition-all duration-200`}
            >
              <button
                type="button"
                onClick={togglePlay}
                aria-label={playing ? 'Pause video preview' : 'Play video preview'}
                className="w-14 h-14 rounded-full bg-dark-surface-container/90 text-dark-on-surface border border-dark-outline-variant flex items-center justify-center transition-transform duration-150 active:scale-95 cursor-pointer"
              >
                {playing ? (
                  <Pause className="w-6 h-6 fill-current" aria-hidden="true" />
                ) : (
                  <Play className="w-6 h-6 fill-current ml-0.5" aria-hidden="true" />
                )}
              </button>

              {/* Corner Crop Handles */}
              <span className="absolute -top-1.5 -left-1.5 w-4 h-4 rounded-xs border-t-4 border-l-4 border-dark-primary pointer-events-none" />
              <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-xs border-t-4 border-r-4 border-dark-primary pointer-events-none" />
              <span className="absolute -bottom-1.5 -left-1.5 w-4 h-4 rounded-xs border-b-4 border-l-4 border-dark-primary pointer-events-none" />
              <span className="absolute -bottom-1.5 -right-1.5 w-4 h-4 rounded-xs border-b-4 border-r-4 border-dark-primary pointer-events-none" />
            </div>
          </div>

          {/* Playback & Mute Row */}
          <div className="w-full max-w-[680px] flex items-center justify-between px-1">
            <span className="font-mono text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              Clip: {formatTimecode(clipDuration)} · {formatTimecode(playhead)}
            </span>

            <button
              type="button"
              onClick={() => onChangeMuted(!muted)}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              aria-pressed={muted}
              className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant transition-colors duration-150 hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-container-highest cursor-pointer"
            >
              {muted ? (
                <VolumeX className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Volume2 className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </main>

        {/* Bottom Trim Range Footer / Right Inspector */}
        <aside className="rounded-t-[28px] lg:rounded-[28px] bg-light-surface-container dark:bg-dark-surface-container border-t lg:border border-light-outline-variant dark:border-dark-outline-variant px-4 sm:px-5 py-6 flex flex-col gap-5 lg:self-center">
          {/* Timestamps */}
          <div className="flex items-center justify-between">
            <div className="flex flex-col">
              <span className="text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Start
              </span>
              <span className="font-mono text-sm font-medium text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {formatTimecode(trimStart)}
              </span>
            </div>

            <div className="flex flex-col items-center">
              <span className="text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Duration
              </span>
              <span className="font-mono text-sm font-medium text-light-primary dark:text-dark-primary tabular-nums">
                {formatTimecode(clipDuration)}
              </span>
            </div>

            <div className="flex flex-col items-end">
              <span className="text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
                End
              </span>
              <span className="font-mono text-sm font-medium text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {formatTimecode(trimEnd)}
              </span>
            </div>
          </div>

          {/* Timeline Filmstrip Track + Active Window */}
          <div className="relative h-14 rounded-2xl bg-light-surface-container-highest dark:bg-dark-surface-container-highest border border-light-outline-variant dark:border-dark-outline-variant overflow-hidden">
            <div className="absolute inset-0 grid grid-cols-6 opacity-55 pointer-events-none">
              {stripImages.map((src, idx) => (
                <SafeImage
                  key={idx}
                  src={src}
                  alt={`Frame ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
              ))}
            </div>

            {/* Active Trim Window */}
            <div
              className="absolute top-0 bottom-0 border-y-2 border-x-4 border-light-primary dark:border-dark-primary bg-light-primary/15 dark:bg-dark-primary/15 pointer-events-none"
              style={{
                left: `${startPct}%`,
                right: `${rightPct}%`,
              }}
            />

            {/* Playhead indicator */}
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-white pointer-events-none"
              style={{ left: `${playheadPct}%` }}
            />
          </div>

          {/* Precision Start / End sliders */}
          <div className="flex flex-col gap-3">
            <label className="flex items-center gap-3">
              <span className="w-11 text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                In
              </span>
              <input
                type="range"
                min={0}
                max={duration}
                step={0.1}
                value={trimStart}
                aria-label="Trim start time"
                onChange={(e) => handleStartChange(Number(e.target.value))}
                className="tv-slider flex-1 bg-light-surface-container-highest dark:bg-dark-surface-container-highest"
              />
            </label>
            <label className="flex items-center gap-3">
              <span className="w-11 text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                Out
              </span>
              <input
                type="range"
                min={0}
                max={duration}
                step={0.1}
                value={trimEnd}
                aria-label="Trim end time"
                onChange={(e) => handleEndChange(Number(e.target.value))}
                className="tv-slider flex-1 bg-light-surface-container-highest dark:bg-dark-surface-container-highest"
              />
            </label>
          </div>

          {/* Crop Ratio Row */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Crop Ratio
            </span>
            <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Video crop ratios">
              {RATIOS.map((r) => {
                const active = ratio === r.key;
                return (
                  <button
                    key={r.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChangeRatio(r.key)}
                    className={`min-h-[38px] rounded-xl font-mono text-xs transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-medium'
                        : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant'
                    }`}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Edit & Filters link */}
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
            className="sm:hidden w-full min-h-[40px] rounded-full text-xs font-medium text-light-primary dark:text-dark-primary flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Replace video</span>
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
