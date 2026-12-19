import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Globe } from 'lucide-react';
import { LANGUAGE_OPTIONS, useI18n } from '../lib/i18n';

interface LanguageSwitcherProps {
  compact?: boolean;
}

export function LanguageSwitcher({ compact = false }: LanguageSwitcherProps) {
  const { lang, setLang, t } = useI18n();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const current = LANGUAGE_OPTIONS.find((opt) => opt.code === lang) ?? LANGUAGE_OPTIONS[0];

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={t.chooseLanguage}
        aria-expanded={open}
        aria-haspopup="listbox"
        data-testid="language-switcher"
        className={`inline-flex items-center gap-1.5 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-container-highest transition-colors cursor-pointer whitespace-nowrap ${
          compact ? 'h-9 px-2.5 text-xs font-semibold' : 'h-10 px-3 text-xs font-semibold'
        }`}
      >
        <Globe className="w-4 h-4 text-light-primary dark:text-dark-primary shrink-0" aria-hidden="true" />
        <span className="font-mono">{current.shortCode}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 opacity-70 transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={t.chooseLanguage}
          className="absolute end-0 mt-2 w-44 rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container shadow-xl py-1.5 z-50"
        >
          {LANGUAGE_OPTIONS.map((option) => {
            const active = option.code === lang;
            return (
              <li key={option.code} role="option" aria-selected={active}>
                <button
                  type="button"
                  data-testid={`lang-option-${option.code}`}
                  onClick={() => {
                    setLang(option.code);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3.5 py-2 text-sm text-start transition-colors cursor-pointer ${
                    active
                      ? 'bg-light-primary-container/20 dark:bg-dark-primary-container/40 text-light-primary dark:text-dark-primary font-semibold'
                      : 'text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-[11px] opacity-70 w-5">{option.shortCode}</span>
                    <span className="truncate">{option.nativeName}</span>
                  </span>
                  {active && <Check className="w-4 h-4 shrink-0" aria-hidden="true" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
