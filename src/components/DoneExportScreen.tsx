import { useState } from 'react';
import { CheckCircle2, Cloud, Download, Loader2, MapPin, Share2, X } from 'lucide-react';
import type { RecentExport } from '../types';
import { formatBytes, triggerDownload } from '../lib/mediaExport';
import { useI18n } from '../lib/i18n';
import { SafeImage } from './SafeImage';

interface DoneExportScreenProps {
  exportItem: RecentExport;
  onOpenMap: (exportId: string) => void;
  onSaveToDrive: (exportItem: RecentExport) => Promise<void>;
  isDriveConnected: boolean;
  onDone: () => void;
}

export function DoneExportScreen({
  exportItem,
  onOpenMap,
  onSaveToDrive,
  isDriveConnected,
  onDone,
}: DoneExportScreenProps) {
  const { t } = useI18n();
  const [shareStatus, setShareStatus] = useState<'idle' | 'shared' | 'copied'>('idle');
  const [driveStatus, setDriveStatus] = useState<'idle' | 'uploading' | 'saved' | 'error'>(
    exportItem.driveFileId ? 'saved' : 'idle'
  );

  const rawDeltaPct =
    exportItem.beforeBytes > 0
      ? Math.round(
          ((exportItem.beforeBytes - exportItem.afterBytes) / exportItem.beforeBytes) * 100
        )
      : 0;
  const deltaPct =
    exportItem.afterBytes > 0 && rawDeltaPct >= 100 ? 99 : rawDeltaPct;

  const deltaLabel =
    deltaPct > 0
      ? `${deltaPct}% smaller`
      : deltaPct < 0
        ? `${Math.abs(deltaPct)}% larger`
        : 'Same size';

  const handleDownload = () => {
    const targetUrl = exportItem.downloadUrl || exportItem.thumbnail;
    triggerDownload(targetUrl, exportItem.filename);
  };

  const handleShare = async () => {
    try {
      if (navigator.share) {
        if (exportItem.downloadUrl && exportItem.downloadUrl.startsWith('blob:')) {
          const resp = await fetch(exportItem.downloadUrl);
          const blob = await resp.blob();
          const file = new File([blob], exportItem.filename, {
            type: exportItem.mimeType || blob.type,
          });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({ files: [file], title: exportItem.filename });
            setShareStatus('shared');
            setTimeout(() => setShareStatus('idle'), 1800);
            return;
          }
        }
        await navigator.share({
          title: exportItem.filename,
          text: `${exportItem.filename} — ${exportItem.afterMeta} (${formatBytes(exportItem.afterBytes)})`,
        });
        setShareStatus('shared');
        setTimeout(() => setShareStatus('idle'), 1800);
        return;
      }
    } catch {
      // User dismissed or share unavailable — fall through cleanly
    }

    if (navigator.clipboard) {
      await navigator.clipboard
        .writeText(
          `${exportItem.filename} · ${exportItem.afterMeta} · ${formatBytes(exportItem.afterBytes)}`
        )
        .catch(() => undefined);
    }
    setShareStatus('copied');
    setTimeout(() => setShareStatus('idle'), 1800);
  };

  return (
    <div className="min-h-screen w-full max-w-lg mx-auto flex flex-col justify-between px-4 sm:px-6 py-6 bg-light-surface dark:bg-dark-surface">
      {/* Minimal Top Bar */}
      <header className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onDone}
          aria-label="Close and return Home"
          className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface transition-colors duration-150 hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-container-highest cursor-pointer"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>

        <span className="font-mono text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Saved locally
        </span>
      </header>

      {/* Success State & Before vs After Card */}
      <main className="flex flex-col items-center gap-7 my-auto py-8">
        <div className="flex flex-col items-center text-center gap-4">
          <div className="w-16 h-16 rounded-full bg-success-container text-on-success-container flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
          </div>

          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-2xl sm:text-3xl font-semibold text-light-on-surface dark:text-dark-on-surface">
              {t.exportComplete}
            </h1>
            <p className="font-mono text-xs sm:text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant break-all">
              {exportItem.filename}
            </p>
          </div>

          <div className="w-28 h-28 rounded-2xl overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest">
            <SafeImage
              src={exportItem.thumbnail}
              alt={exportItem.filename}
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        {/* Before vs After Size Comparison Card */}
        <article className="w-full rounded-[28px] bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-6 flex flex-col gap-4">
          <header className="flex items-center justify-between gap-3">
            <h2 className="font-title text-base font-semibold text-light-on-surface dark:text-dark-on-surface">
              Before vs After
            </h2>
            <span className="font-mono text-xs font-medium text-emerald-700 dark:text-on-success-container tabular-nums">
              {deltaLabel}
            </span>
          </header>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-1">
              <span className="text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t.beforeLabel}
              </span>
              <span className="font-mono text-xl font-medium text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {formatBytes(exportItem.beforeBytes)}
              </span>
              <span className="font-mono text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {exportItem.beforeMeta}
              </span>
            </div>

            <div className="rounded-2xl bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-primary dark:border-dark-primary p-4 flex flex-col gap-1">
              <span className="text-xs font-medium text-light-primary dark:text-dark-primary">
                {t.afterLabel}
              </span>
              <span className="font-mono text-xl font-medium text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {formatBytes(exportItem.afterBytes)}
              </span>
              <span className="font-mono text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {exportItem.afterMeta}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono tabular-nums truncate">
              Grade: {exportItem.filterName} · {exportItem.filterIntensity}%
            </p>
            <button
              type="button"
              onClick={() => onOpenMap(exportItem.id)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-light-primary dark:text-dark-primary hover:underline cursor-pointer shrink-0 whitespace-nowrap"
            >
              <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{exportItem.geoTag ? exportItem.geoTag.label : 'Pin on Map'}</span>
            </button>
          </div>
        </article>
      </main>

      {/* Primary Download / Share & Secondary Done Actions */}
      <footer className="flex flex-col gap-2.5">
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleDownload}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary px-5 py-3 text-sm font-semibold transition-opacity duration-150 hover:opacity-90 active:scale-[0.98] cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>{t.downloadFile}</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant px-5 py-3 text-sm font-semibold transition-colors duration-150 hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-container-highest active:scale-[0.98] cursor-pointer whitespace-nowrap"
          >
            <Share2 className="w-4 h-4" aria-hidden="true" />
            <span>
              {shareStatus === 'shared'
                ? 'Shared'
                : shareStatus === 'copied'
                  ? 'Summary copied'
                  : 'Share'}
            </span>
          </button>
        </div>

        <button
          type="button"
          disabled={driveStatus === 'uploading'}
          onClick={async () => {
            setDriveStatus('uploading');
            try {
              await onSaveToDrive(exportItem);
              setDriveStatus('saved');
            } catch {
              setDriveStatus('error');
            }
          }}
          className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant px-6 py-2.5 text-sm font-semibold transition-colors duration-150 hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-container-highest disabled:opacity-60 cursor-pointer"
        >
          {driveStatus === 'uploading' ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <Cloud className="w-4 h-4 text-light-primary dark:text-dark-primary" aria-hidden="true" />
          )}
          <span>
            {driveStatus === 'uploading'
              ? 'Uploading to Drive...'
              : driveStatus === 'saved'
                ? 'Saved to Google Drive'
                : driveStatus === 'error'
                  ? 'Retry Google Drive upload'
                  : isDriveConnected
                    ? 'Save to Google Drive'
                    : 'Connect Google Drive to save'}
          </span>
        </button>

        <button
          type="button"
          onClick={onDone}
          className="w-full min-h-[48px] inline-flex items-center justify-center rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant px-6 py-3 text-sm font-semibold transition-colors duration-150 hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-container-highest cursor-pointer"
        >
          <span>{t.done}</span>
        </button>
      </footer>
    </div>
  );
}
