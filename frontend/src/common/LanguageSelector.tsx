import { type Locale, useI18n } from './I18n';

export function LanguageSelector() {
  const { locale, setLocale, t } = useI18n();
  const labels: Record<Locale, string> = {
    'en-US': 'English',
    'pt-BR': 'Português',
    'es-ES': 'Español',
    'fr-FR': 'Français',
  };

  return (
    <label className='flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300'>
      <span className='sr-only'>{t('language.label')}</span>
      <select
        aria-label={t('language.label')}
        className='rounded-full border border-slate-300 bg-white px-2 py-1.5 text-xs dark:border-slate-600 dark:bg-slate-800'
        value={locale}
        onChange={event => setLocale(event.target.value as Locale)}
      >
        {Object.entries(labels).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}
