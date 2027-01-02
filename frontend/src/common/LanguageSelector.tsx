import { Globe2 } from 'lucide-react';

import { type Locale, useI18n } from './I18n';

export function LanguageSelector() {
  const { locale, setLocale, t } = useI18n();
  const labels: Record<Locale, string> = {
    'en-US': 'English',
    'pt-BR': 'Português',
    'es-MX': 'Español (México)',
    'fr-CA': 'Français (Canada)',
  };

  return (
    <details className='relative'>
      <summary
        className='flex h-10 cursor-pointer list-none items-center justify-center gap-2 rounded-full border border-slate-300 px-0 text-slate-700 lg:w-[118px] lg:px-3 dark:border-slate-600 dark:text-slate-200'
        aria-label={t('language.label')}
      >
        <Globe2 aria-hidden='true' className='h-4 w-4' />
        <span className='hidden max-w-[74px] truncate text-xs font-semibold lg:inline'>
          {labels[locale]}
        </span>
      </summary>
      <div className='absolute right-0 z-50 mt-2 w-52 rounded-xl border border-slate-300 bg-white p-2 text-slate-950 shadow-xl dark:border-slate-600 dark:bg-slate-900 dark:text-white'>
        {Object.entries(labels).map(([value, label]) => (
          <button
            type='button'
            key={value}
            className='flex min-h-11 w-full items-center rounded-lg px-3 text-left text-sm font-semibold text-slate-900 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800'
            aria-current={locale === value ? 'true' : undefined}
            onClick={() => setLocale(value as Locale)}
          >
            {label}
          </button>
        ))}
      </div>
    </details>
  );
}
