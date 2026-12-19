import { useRef, useState, type DragEvent } from 'react';
import {
  ArrowRight,
  ChevronRight,
  Cloud,
  Crop,
  Crown,
  Film,
  MapPin,
  Moon,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import type { RecentExport } from '../types';
import { formatBytes } from '../lib/mediaExport';
import { useI18n } from '../lib/i18n';
import { LanguageSwitcher } from './LanguageSwitcher';
import { SafeImage } from './SafeImage';

interface HomeScreenProps {
  recentExports: RecentExport[];
  theme: 'dark' | 'light';
  isProPreview: boolean;
  onToggleTheme: () => void;
  onOpenProModal: () => void;
  onOpenImageEditor: (file?: File) => void;
  onOpenVideoEditor: (file?: File) => void;
  onOpenFilters: (file?: File) => void;
  onOpenAiStudio: () => void;
  onOpenMap: () => void;
  onOpenDrive: () => void;
  onSelectExport: (item: RecentExport) => void;
  onDeleteExport: (id: string) => void;
}

export function HomeScreen({
  recentExports,
  theme,
  isProPreview,
  onToggleTheme,
  onOpenProModal,
  onOpenImageEditor,
  onOpenVideoEditor,
  onOpenFilters,
  onOpenAiStudio,
  onOpenMap,
  onOpenDrive,
  onSelectExport,
  onDeleteExport,
}: HomeScreenProps) {
  const { dir, t } = useI18n();
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const filterInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const arrowFlip = dir === 'rtl' ? 'rotate-180 group-hover:-translate-x-0.5' : 'group-hover:translate-x-0.5';

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    if (file.type.startsWith('video/')) {
      onOpenVideoEditor(file);
    } else if (file.type.startsWith('image/')) {
      onOpenImageEditor(file);
    }
  };

  return (
    <div
      className="min-h-screen w-full flex flex-col"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
    >
      {/* Hidden local file pickers */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onOpenImageEditor(f);
          e.target.value = '';
        }}
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/mp4,video/quicktime,video/webm,video/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onOpenVideoEditor(f);
          e.target.value = '';
        }}
      />
      <input
        ref={filterInputRef}
        type="file"
        accept="image/*,video/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onOpenFilters(f);
          e.target.value = '';
        }}
      />

      {/* Top Header */}
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex items-center justify-between gap-3">
        <span className="font-headline text-2xl font-bold tracking-tight text-light-on-surface dark:text-dark-on-surface whitespace-nowrap shrink-0">
          TrimVault
        </span>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <div className="hidden md:flex items-center gap-1.5 text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
            <ShieldCheck className="w-4 h-4 text-light-primary dark:text-dark-primary shrink-0" aria-hidden="true" />
            <span>{t.offlineBadge}</span>
            <span aria-hidden="true">·</span>
            <span>{t.privateBadge}</span>
          </div>

          <button
            type="button"
            data-testid="header-pro-btn"
            onClick={onOpenProModal}
            className={`inline-flex items-center gap-1.5 h-10 px-3 rounded-full text-xs font-bold transition-colors cursor-pointer whitespace-nowrap border ${
              isProPreview
                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35'
                : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-outline-variant hover:border-amber-500/50'
            }`}
          >
            <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" aria-hidden="true" />
            <span>{isProPreview ? t.proPreviewActive : t.proBadge}</span>
          </button>

          <LanguageSwitcher />

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? t.switchToLight : t.switchToDark}
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface transition-colors duration-150 hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-container-highest shrink-0 cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="w-4.5 h-4.5" aria-hidden="true" />
            ) : (
              <Moon className="w-4.5 h-4.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main
        className={`flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-10 pt-2 lg:pt-6 transition-opacity duration-150 ${
          dragging ? 'ring-2 ring-light-primary dark:ring-dark-primary rounded-3xl' : ''
        }`}
      >
        <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-8 lg:gap-12 items-start">
          {/* Left Column: Intro + Tool Cards */}
          <section aria-label="Media tools" className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
              <div className="flex md:hidden items-center gap-1.5 text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <ShieldCheck className="w-3.5 h-3.5 text-light-primary dark:text-dark-primary" aria-hidden="true" />
                <span>{t.offlineBadge}</span>
                <span aria-hidden="true">·</span>
                <span>{t.privateBadge}</span>
              </div>
              <h1
                className="font-headline text-3xl sm:text-4xl font-bold tracking-tight text-light-on-surface dark:text-dark-on-surface"
                style={{ textWrap: 'balance' }}
              >
                {t.homeHeadline}
              </h1>
              <p className="text-sm sm:text-base text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-xl leading-relaxed">
                {t.homeSubtitle}
              </p>
            </div>

            {/* Primary 2-Card Grid matching Home.html */}
            <div className="grid grid-cols-2 items-stretch gap-3 sm:gap-4">
              {/* Crop Image Card */}
              <div className="group h-full min-h-[188px] rounded-[28px] bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-4 sm:p-5 flex flex-col justify-between gap-4 transition-colors duration-150 hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high">
                <button
                  type="button"
                  onClick={() => onOpenImageEditor()}
                  className="flex-1 flex flex-col justify-between gap-6 text-start cursor-pointer w-full"
                >
                  <div className="w-full flex items-center justify-between gap-2">
                    <div className="w-12 h-12 rounded-2xl bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container flex items-center justify-center shrink-0">
                      <Crop className="w-6 h-6" aria-hidden="true" />
                    </div>
                    <ArrowRight
                      className={`w-5 h-5 text-light-on-surface-variant dark:text-dark-on-surface-variant transition-transform duration-150 shrink-0 ${arrowFlip}`}
                      aria-hidden="true"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <h2 className="font-headline text-lg sm:text-xl font-semibold text-light-on-surface dark:text-dark-on-surface">
                      {t.cropImageTitle}
                    </h2>
                    <p className="text-xs sm:text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {t.cropImageSub}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  aria-label={t.openFile}
                  className="self-start inline-flex items-center gap-1.5 text-xs font-medium text-light-primary dark:text-dark-primary hover:underline cursor-pointer whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.openFile}</span>
                </button>
              </div>

              {/* Crop Video Card */}
              <div className="group h-full min-h-[188px] rounded-[28px] bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-4 sm:p-5 flex flex-col justify-between gap-4 transition-colors duration-150 hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high">
                <button
                  type="button"
                  onClick={() => onOpenVideoEditor()}
                  className="flex-1 flex flex-col justify-between gap-6 text-start cursor-pointer w-full"
                >
                  <div className="w-full flex items-center justify-between gap-2">
                    <div className="w-12 h-12 rounded-2xl bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container flex items-center justify-center shrink-0">
                      <Film className="w-6 h-6" aria-hidden="true" />
                    </div>
                    <ArrowRight
                      className={`w-5 h-5 text-light-on-surface-variant dark:text-dark-on-surface-variant transition-transform duration-150 shrink-0 ${arrowFlip}`}
                      aria-hidden="true"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <h2 className="font-headline text-lg sm:text-xl font-semibold text-light-on-surface dark:text-dark-on-surface">
                      {t.cropVideoTitle}
                    </h2>
                    <p className="text-xs sm:text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {t.cropVideoSub}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => videoInputRef.current?.click()}
                  aria-label={t.openFile}
                  className="self-start inline-flex items-center gap-1.5 text-xs font-medium text-light-primary dark:text-dark-primary hover:underline cursor-pointer whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.openFile}</span>
                </button>
              </div>
            </div>

            {/* Edit & Filters Quick Entry */}
            <div className="group rounded-[24px] bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-4 sm:p-5 flex items-center justify-between gap-4 transition-colors duration-150 hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high">
              <button
                type="button"
                onClick={() => onOpenFilters()}
                className="flex items-center justify-between gap-4 min-w-0 flex-1 text-start cursor-pointer"
              >
                <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                  <div className="w-12 h-12 rounded-2xl bg-light-surface-container-highest dark:bg-dark-surface-container-highest text-light-on-surface dark:text-dark-on-surface flex items-center justify-center shrink-0">
                    <SlidersHorizontal className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <h2 className="font-headline text-base sm:text-lg font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                      {t.filtersTitle}
                    </h2>
                    <p className="text-xs sm:text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                      {t.filtersSub}
                    </p>
                  </div>
                </div>
                <ArrowRight
                  className={`w-5 h-5 text-light-on-surface-variant dark:text-dark-on-surface-variant transition-transform duration-150 shrink-0 ${arrowFlip}`}
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                onClick={() => filterInputRef.current?.click()}
                aria-label={t.loadLabel}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.loadLabel}</span>
              </button>
            </div>

            {/* AI Studio · Pro Entry */}
            <button
              type="button"
              data-testid="open-ai-studio-card"
              onClick={onOpenAiStudio}
              className="group w-full rounded-[24px] bg-gradient-to-br from-amber-500/12 via-light-surface-container to-light-surface-container dark:from-amber-500/15 dark:via-dark-surface-container dark:to-dark-surface-container border border-amber-500/35 p-4 sm:p-5 flex items-center justify-between gap-4 text-start transition-colors duration-150 hover:border-amber-500/60 cursor-pointer"
            >
              <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="flex flex-col gap-0.5 min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <h2 className="font-headline text-base sm:text-lg font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                      {t.aiStudioTitle}
                    </h2>
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 px-2 py-0.5 text-[10px] font-bold tracking-wide shrink-0">
                      <Crown className="w-2.5 h-2.5" aria-hidden="true" />
                      {isProPreview ? t.proPreviewActive : t.proBadge}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                    {t.aiStudioSub}
                  </p>
                </div>
              </div>
              <ArrowRight
                className={`w-5 h-5 text-amber-600 dark:text-amber-300 transition-transform duration-150 shrink-0 ${arrowFlip}`}
                aria-hidden="true"
              />
            </button>

            {/* Secondary Utilities Grid: Location Map & Google Drive */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={onOpenMap}
                className="group w-full rounded-[24px] bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-4 flex items-center justify-between gap-3 text-start transition-colors duration-150 hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-light-primary-container/15 dark:bg-dark-primary/15 text-light-primary dark:text-dark-primary flex items-center justify-center shrink-0">
                    <MapPin className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <h2 className="font-headline text-sm sm:text-base font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                      {t.mapTitle}
                    </h2>
                    <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                      {t.mapSub}
                    </p>
                  </div>
                </div>
                <ArrowRight
                  className={`w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant transition-transform duration-150 shrink-0 ${arrowFlip}`}
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                onClick={onOpenDrive}
                className="group w-full rounded-[24px] bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-4 flex items-center justify-between gap-3 text-start transition-colors duration-150 hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-light-secondary-container/25 dark:bg-dark-secondary-container/50 text-light-on-surface dark:text-dark-on-secondary-container flex items-center justify-center shrink-0">
                    <Cloud className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <h2 className="font-headline text-sm sm:text-base font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                      {t.driveTitle}
                    </h2>
                    <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                      {t.driveSub}
                    </p>
                  </div>
                </div>
                <ArrowRight
                  className={`w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant transition-transform duration-150 shrink-0 ${arrowFlip}`}
                  aria-hidden="true"
                />
              </button>
            </div>
          </section>

          {/* Right Column: Recent Exports List */}
          <section
            aria-labelledby="recent-exports-heading"
            className="flex flex-col gap-4 lg:pt-2"
          >
            <div className="flex items-center justify-between gap-4">
              <h2
                id="recent-exports-heading"
                className="font-title text-base font-semibold text-light-on-surface dark:text-dark-on-surface"
              >
                {t.recentExports}
              </h2>
              <span className="font-mono text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {recentExports.length}{' '}
                {recentExports.length === 1 ? t.localFileSingular : t.localFilePlural}
              </span>
            </div>

            {recentExports.length === 0 ? (
              <div className="rounded-2xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-8 text-center flex flex-col items-center gap-2">
                <p className="text-sm font-medium text-light-on-surface dark:text-dark-on-surface">
                  {t.noExportsTitle}
                </p>
                <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {t.noExportsSub}
                </p>
              </div>
            ) : (
              <ul className="flex flex-col gap-2.5">
                {recentExports.map((item) => (
                  <li
                    key={item.id}
                    className="group flex items-center justify-between gap-2 rounded-2xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-2.5 sm:p-3 transition-colors duration-150 hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectExport(item)}
                      className="flex items-center gap-3 min-w-0 flex-1 text-start cursor-pointer"
                    >
                      <SafeImage
                        src={item.thumbnail}
                        alt={item.filename}
                        className="w-12 h-12 rounded-lg object-cover shrink-0"
                      />
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="text-sm font-medium text-light-on-surface dark:text-dark-on-surface truncate">
                          {item.filename}
                        </span>
                        <span
                          dir="ltr"
                          className="font-mono text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums truncate self-start"
                        >
                          {item.afterMeta} · {formatBytes(item.afterBytes)}
                        </span>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onDeleteExport(item.id)}
                        aria-label={`Remove ${item.filename}`}
                        className="inline-flex items-center justify-center w-9 h-9 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:text-light-error dark:hover:text-dark-error transition-opacity cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectExport(item)}
                        aria-label={`View export details for ${item.filename}`}
                        className="inline-flex items-center justify-center w-9 h-9 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer"
                      >
                        <ChevronRight
                          className={`w-5 h-5 ${dir === 'rtl' ? 'rotate-180' : ''}`}
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {dragging && (
              <div className="rounded-2xl border border-dashed border-light-primary dark:border-dark-primary bg-light-primary/5 dark:bg-dark-primary/10 px-4 py-3 text-center text-xs font-medium text-light-primary dark:text-dark-primary">
                {t.dropHint}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
