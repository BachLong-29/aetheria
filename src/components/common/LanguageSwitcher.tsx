'use client';

import { useLocale, useTranslations } from 'next-intl';

import { useChangeLocale } from '@/features/profile/hooks/useChangeLocale';
import { localeLabels, locales, type Locale } from '@/i18n/config';

export function LanguageSwitcher() {
  const locale = useLocale() as Locale;
  const t = useTranslations('common');
  const changeLocale = useChangeLocale();

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    changeLocale(e.target.value as Locale);
  };

  return (
    <select
      value={locale}
      onChange={handleChange}
      aria-label={t('selectLanguage')}
      className="cursor-pointer rounded-md border border-input bg-background px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
    >
      {locales.map((loc) => (
        <option key={loc} value={loc}>
          {localeLabels[loc]}
        </option>
      ))}
    </select>
  );
}
