import { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Copy,
  Crown,
  Loader2,
  Lock,
  Sparkles,
  Upload,
  Wand2,
} from 'lucide-react';
import type { ActiveImageMedia, AdjustValues, FilterPreset } from '../types';
import {
  ALLOWED_TONES,
  type CaptionResult,
  type CaptionTone,
  type GradeSuggestion,
  LANGUAGE_LABELS,
} from '../lib/aiValidation';
import { buildCssFilter, getPresetById } from '../lib/filters';
import { imageUrlToCompactBase64 } from '../lib/imageToBase64';
import { useI18n } from '../lib/i18n';
import { LanguageSwitcher } from './LanguageSwitcher';
import { SafeImage } from './SafeImage';

interface AiStudioScreenProps {
  imageMedia: ActiveImageMedia;
  preset: FilterPreset;
  intensity: number;
  adjust: AdjustValues;
  isProPreview: boolean;
  onOpenProModal: () => void;
  onExitProPreview: () => void;
  onReplaceImage: (file: File) => void;
  onApplyGrade: (suggestion: GradeSuggestion) => void;
  onBack: () => void;
}

export function AiStudioScreen({
  imageMedia,
  preset,
  intensity,
  adjust,
  isProPreview,
  onOpenProModal,
  onExitProPreview,
  onReplaceImage,
  onApplyGrade,
  onBack,
}: AiStudioScreenProps) {
  const { lang, dir, t } = useI18n();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [tone, setTone] = useState<CaptionTone>('editorial');
  const [gradeLoading, setGradeLoading] = useState(false);
  const [gradeError, setGradeError] = useState<string | null>(null);
  const [gradeResult, setGradeResult] = useState<GradeSuggestion | null>(null);

  const [captionLoading, setCaptionLoading] = useState(false);
  const [captionError, setCaptionError] = useState<string | null>(null);
  const [captionResult, setCaptionResult] = useState<CaptionResult | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const toneLabelMap: Record<CaptionTone, string> = {
    editorial: t.aiToneEditorial,
    casual: t.aiToneCasual,
    minimal: t.aiToneMinimal,
    marketing: t.aiToneMarketing,
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // Clipboard API may be blocked in restricted contexts
    }
  };

  const aiProxyBase = (
    (import.meta.env.VITE_AI_PROXY_URL as string | undefined) ?? ''
  ).replace(/\/+$/, '');

  const requestSuggestGrade = async () => {
    if (!isProPreview) {
      onOpenProModal();
      return;
    }
    setGradeLoading(true);
    setGradeError(null);
    try {
      const encoded = await imageUrlToCompactBase64(imageMedia.url);
      const res = await fetch(`${aiProxyBase}/api/ai/suggest-grade`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: encoded.imageBase64,
          mimeType: encoded.mimeType,
          language: lang,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as Partial<GradeSuggestion> & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      setGradeResult(data as GradeSuggestion);
    } catch (err) {
      setGradeError(err instanceof Error ? err.message : 'Unable to analyze photo right now.');
    } finally {
      setGradeLoading(false);
    }
  };

  const requestCaption = async () => {
    if (!isProPreview) {
      onOpenProModal();
      return;
    }
    setCaptionLoading(true);
    setCaptionError(null);
    try {
      const encoded = await imageUrlToCompactBase64(imageMedia.url);
      const res = await fetch(`${aiProxyBase}/api/ai/caption`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: encoded.imageBase64,
          mimeType: encoded.mimeType,
          language: lang,
          tone,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as Partial<CaptionResult> & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      setCaptionResult(data as CaptionResult);
    } catch (err) {
      setCaptionError(err instanceof Error ? err.message : 'Unable to generate copy right now.');
    } finally {
      setCaptionLoading(false);
    }
  };

  const previewCss = gradeResult
    ? buildCssFilter(getPresetById(gradeResult.presetId), gradeResult.intensity / 100, {
        brightness: gradeResult.brightness,
        contrast: gradeResult.contrast,
        saturation: gradeResult.saturation,
        warmth: gradeResult.warmth,
      })
    : buildCssFilter(preset, intensity, adjust);

  return (
    <div className="min-h-screen w-full flex flex-col">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            setGradeResult(null);
            setCaptionResult(null);
            setGradeError(null);
            setCaptionError(null);
            onReplaceImage(f);
          }
          e.target.value = '';
        }}
      />

      {/* Top Header */}
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label={t.back}
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-container-highest transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className={`w-5 h-5 ${dir === 'rtl' ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="font-headline text-xl sm:text-2xl font-bold text-light-on-surface dark:text-dark-on-surface truncate">
              {t.aiStudioHeader}
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 px-2 py-0.5 text-[11px] font-bold tracking-wide shrink-0">
              <Crown className="w-3 h-3" aria-hidden="true" />
              {isProPreview ? t.proPreviewActive : t.proBadge}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <LanguageSwitcher compact />
          {isProPreview ? (
            <button
              type="button"
              onClick={onExitProPreview}
              className="h-9 px-3 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer whitespace-nowrap"
            >
              {t.aiReturnToFree}
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenProModal}
              className="h-9 px-3.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-xs font-semibold hover:opacity-90 cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
            >
              <Crown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.upgradePro}</span>
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 pt-2">
        <div className="grid grid-cols-1 lg:grid-cols-[0.95fr_1.05fr] gap-6 lg:gap-8 items-start">
          {/* Left: Photo Preview Card */}
          <section className="rounded-[28px] border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container p-4 sm:p-5 flex flex-col gap-4">
            <div className="relative rounded-2xl overflow-hidden bg-black/20 aspect-[4/5] max-h-[460px] w-full flex items-center justify-center">
              <SafeImage
                src={imageMedia.url}
                alt={imageMedia.filename}
                className="w-full h-full object-cover transition-[filter] duration-300"
                style={{ filter: previewCss }}
              />
              {!isProPreview && (
                <div className="absolute inset-0 bg-black/55 backdrop-blur-[2px] flex flex-col items-center justify-center text-center p-6 gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-400/40 text-amber-300 flex items-center justify-center">
                    <Lock className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <h2 className="font-headline text-xl font-bold text-white max-w-xs text-balance">
                    {t.aiLockedTitle}
                  </h2>
                  <p className="text-xs sm:text-sm text-white/80 max-w-sm leading-relaxed">
                    {t.aiLockedBody}
                  </p>
                  <button
                    type="button"
                    data-testid="ai-unlock-cta"
                    onClick={onOpenProModal}
                    className="mt-1 inline-flex items-center gap-2 rounded-full bg-amber-400 text-zinc-950 px-5 py-2.5 text-sm font-bold hover:bg-amber-300 transition-colors cursor-pointer"
                  >
                    <Crown className="w-4 h-4" aria-hidden="true" />
                    <span>{t.aiUnlockCta}</span>
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="text-sm font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                  {imageMedia.filename}
                </span>
                <span className="font-mono text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {imageMedia.width} × {imageMedia.height}
                </span>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-xs font-semibold text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-container-highest cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.aiChangeImage}</span>
              </button>
            </div>

            <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {t.aiActiveLanguageNote}{' '}
              <strong className="text-light-on-surface dark:text-dark-on-surface">
                {LANGUAGE_LABELS[lang]}
              </strong>
              . {t.aiServerNotice}
            </p>
          </section>

          {/* Right: AI Tools */}
          <div className="flex flex-col gap-5">
            {/* Tool 1: AI Auto-Grade Advisor */}
            <section className="rounded-[28px] border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container p-5 sm:p-6 flex flex-col gap-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container flex items-center justify-center shrink-0">
                    <Wand2 className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <h2 className="font-headline text-lg font-semibold text-light-on-surface dark:text-dark-on-surface">
                      {t.aiAutoGradeTitle}
                    </h2>
                    <p className="text-xs sm:text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
                      {t.aiAutoGradeDesc}
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                data-testid="ai-suggest-grade-btn"
                onClick={() => void requestSuggestGrade()}
                disabled={gradeLoading}
                className="self-start inline-flex items-center gap-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary px-5 py-2.5 text-sm font-semibold hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer"
              >
                {gradeLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : isProPreview ? (
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Lock className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{gradeLoading ? t.aiAnalyzing : t.aiAnalyzeGrade}</span>
              </button>

              {gradeError && (
                <div
                  role="alert"
                  className="rounded-2xl border border-red-500/30 bg-red-500/10 p-3.5 flex items-start justify-between gap-3 text-xs sm:text-sm text-red-700 dark:text-red-300"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{gradeError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void requestSuggestGrade()}
                    className="font-semibold underline whitespace-nowrap cursor-pointer"
                  >
                    {t.retry}
                  </button>
                </div>
              )}

              {gradeResult && (
                <div className="rounded-2xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {t.aiRecommendedPreset}
                    </span>
                    <span className="font-headline text-sm font-bold text-light-primary dark:text-dark-primary">
                      {getPresetById(gradeResult.presetId).name} · {gradeResult.intensity}%
                    </span>
                  </div>
                  <p className="text-sm text-light-on-surface dark:text-dark-on-surface leading-relaxed">
                    {gradeResult.reason}
                  </p>
                  <div className="grid grid-cols-4 gap-2 text-center font-mono text-xs tabular-nums">
                    <div className="rounded-xl bg-light-surface-container dark:bg-dark-surface-container py-2 px-1">
                      <div className="text-[10px] opacity-70">{t.brightness}</div>
                      <div className="font-semibold">
                        {gradeResult.brightness > 0 ? `+${gradeResult.brightness}` : gradeResult.brightness}
                      </div>
                    </div>
                    <div className="rounded-xl bg-light-surface-container dark:bg-dark-surface-container py-2 px-1">
                      <div className="text-[10px] opacity-70">{t.contrast}</div>
                      <div className="font-semibold">
                        {gradeResult.contrast > 0 ? `+${gradeResult.contrast}` : gradeResult.contrast}
                      </div>
                    </div>
                    <div className="rounded-xl bg-light-surface-container dark:bg-dark-surface-container py-2 px-1">
                      <div className="text-[10px] opacity-70">{t.saturation}</div>
                      <div className="font-semibold">
                        {gradeResult.saturation > 0 ? `+${gradeResult.saturation}` : gradeResult.saturation}
                      </div>
                    </div>
                    <div className="rounded-xl bg-light-surface-container dark:bg-dark-surface-container py-2 px-1">
                      <div className="text-[10px] opacity-70">{t.warmth}</div>
                      <div className="font-semibold">
                        {gradeResult.warmth > 0 ? `+${gradeResult.warmth}` : gradeResult.warmth}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onApplyGrade(gradeResult)}
                    className="self-start inline-flex items-center gap-2 rounded-full bg-light-surface-container-highest dark:bg-dark-surface-container-highest text-light-on-surface dark:text-dark-on-surface px-4 py-2 text-xs font-semibold hover:opacity-90 cursor-pointer"
                  >
                    <Check className="w-4 h-4 text-light-primary dark:text-dark-primary" aria-hidden="true" />
                    <span>{t.aiApplyGrade}</span>
                  </button>
                </div>
              )}
            </section>

            {/* Tool 2: AI Multilingual Caption & Alt Text */}
            <section className="rounded-[28px] border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container p-5 sm:p-6 flex flex-col gap-4">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-2xl bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="flex flex-col gap-1">
                  <h2 className="font-headline text-lg font-semibold text-light-on-surface dark:text-dark-on-surface">
                    {t.aiCaptionTitle}
                  </h2>
                  <p className="text-xs sm:text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
                    {t.aiCaptionDesc}
                  </p>
                </div>
              </div>

              {/* Tone selector */}
              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {t.aiToneLabel}
                </span>
                <div className="flex flex-wrap gap-2">
                  {ALLOWED_TONES.map((item) => {
                    const active = tone === item;
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setTone(item)}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                            : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-container-highest'
                        }`}
                      >
                        {toneLabelMap[item]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                data-testid="ai-generate-caption-btn"
                onClick={() => void requestCaption()}
                disabled={captionLoading}
                className="self-start inline-flex items-center gap-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary px-5 py-2.5 text-sm font-semibold hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer"
              >
                {captionLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : isProPreview ? (
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Lock className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{captionLoading ? t.aiGenerating : t.aiGenerateCaption}</span>
              </button>

              {captionError && (
                <div
                  role="alert"
                  className="rounded-2xl border border-red-500/30 bg-red-500/10 p-3.5 flex items-start justify-between gap-3 text-xs sm:text-sm text-red-700 dark:text-red-300"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{captionError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void requestCaption()}
                    className="font-semibold underline whitespace-nowrap cursor-pointer"
                  >
                    {t.retry}
                  </button>
                </div>
              )}

              {captionResult && (
                <div className="rounded-2xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-3.5">
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {t.aiCaptionLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopy('caption', captionResult.caption)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-light-primary dark:text-dark-primary cursor-pointer"
                      >
                        {copiedKey === 'caption' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedKey === 'caption' ? t.copied : t.copy}</span>
                      </button>
                    </div>
                    <p className="text-sm text-light-on-surface dark:text-dark-on-surface leading-relaxed">
                      {captionResult.caption}
                    </p>
                  </div>

                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {t.aiAltTextLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopy('alt', captionResult.altText)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-light-primary dark:text-dark-primary cursor-pointer"
                      >
                        {copiedKey === 'alt' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedKey === 'alt' ? t.copied : t.copy}</span>
                      </button>
                    </div>
                    <p className="text-xs sm:text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
                      {captionResult.altText}
                    </p>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {t.aiHashtagsLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopy(
                            'all',
                            `${captionResult.caption}\n\n${captionResult.hashtags.join(' ')}`
                          )
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-light-primary dark:text-dark-primary cursor-pointer"
                      >
                        {copiedKey === 'all' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedKey === 'all' ? t.copied : t.aiCopyAll}</span>
                      </button>
                    </div>
                    <p className="text-xs font-mono text-light-primary dark:text-dark-primary leading-relaxed break-words">
                      {captionResult.hashtags.join(' ')}
                    </p>
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
