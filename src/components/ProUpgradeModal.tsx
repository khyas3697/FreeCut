import { useState } from 'react';
import { Check, Crown, Sparkles, X } from 'lucide-react';
import { useI18n } from '../lib/i18n';

interface ProUpgradeModalProps {
  open: boolean;
  isProPreview: boolean;
  onClose: () => void;
  onActivatePreview: () => void;
  onDeactivatePreview: () => void;
}

export function ProUpgradeModal({
  open,
  isProPreview,
  onClose,
  onActivatePreview,
  onDeactivatePreview,
}: ProUpgradeModalProps) {
  const { t } = useI18n();
  const [billing, setBilling] = useState<'monthly' | 'annual'>('annual');

  if (!open) return null;

  const perks = [t.proPerkGrade, t.proPerkCaptions, t.proPerkLanguages, t.proPerkSync];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pro-modal-title"
      data-testid="pro-upgrade-modal"
    >
      <div className="relative w-full max-w-lg rounded-[28px] border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container p-6 sm:p-7 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label={t.cancel}
          className="absolute top-4 end-4 inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2 pe-8">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              <Crown className="w-4 h-4" aria-hidden="true" />
              <span>{t.proModalEyebrow}</span>
            </div>
            <h2
              id="pro-modal-title"
              className="font-headline text-2xl sm:text-3xl font-bold text-light-on-surface dark:text-dark-on-surface tracking-tight"
            >
              {t.proModalTitle}
            </h2>
            <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
              {t.proModalSubtitle}
            </p>
          </div>

          {/* Billing cycle switcher */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-light-surface-container-high dark:bg-dark-surface-container-high">
            <button
              type="button"
              onClick={() => setBilling('monthly')}
              className={`rounded-xl py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                billing === 'monthly'
                  ? 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface shadow-sm'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              {t.proBillingMonthly}
            </button>
            <button
              type="button"
              onClick={() => setBilling('annual')}
              className={`rounded-xl py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                billing === 'annual'
                  ? 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface shadow-sm'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              <span>{t.proBillingAnnual}</span>
              <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                {t.proSaveTag}
              </span>
            </button>
          </div>

          {/* Price readout */}
          <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low px-4 py-3.5 flex items-baseline gap-1.5">
            <span className="font-headline text-3xl font-bold text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {billing === 'annual' ? t.proPriceAnnual : t.proPriceMonthly}
            </span>
            <span className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {billing === 'annual' ? t.proPerYear : t.proPerMonth}
            </span>
          </div>

          {/* Perks */}
          <ul className="flex flex-col gap-2.5">
            {perks.map((perk) => (
              <li
                key={perk}
                className="flex items-start gap-2.5 text-sm text-light-on-surface dark:text-dark-on-surface"
              >
                <span className="mt-0.5 inline-flex items-center justify-center w-5 h-5 rounded-full bg-light-primary/15 dark:bg-dark-primary/20 text-light-primary dark:text-dark-primary shrink-0">
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
                <span>{perk}</span>
              </li>
            ))}
          </ul>

          {/* Transparent billing disclaimer */}
          <p className="rounded-xl bg-amber-500/10 border border-amber-500/25 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
            {isProPreview ? t.proManageActive : t.proPreviewDisclaimer}
          </p>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            {isProPreview ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onDeactivatePreview();
                    onClose();
                  }}
                  className="flex-1 rounded-full border border-light-outline dark:border-dark-outline py-3 px-4 text-sm font-semibold text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors cursor-pointer"
                >
                  {t.proExitPreview}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary py-3 px-4 text-sm font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                >
                  {t.done}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="sm:flex-1 rounded-full border border-light-outline dark:border-dark-outline py-3 px-4 text-sm font-semibold text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors cursor-pointer"
                >
                  {t.proKeepFree}
                </button>
                <button
                  type="button"
                  data-testid="activate-pro-preview-btn"
                  onClick={() => {
                    onActivatePreview();
                    onClose();
                  }}
                  className="sm:flex-[1.4] inline-flex items-center justify-center gap-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary py-3 px-5 text-sm font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>{t.proStartPreview}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
