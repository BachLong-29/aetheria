'use client';

import { useLocale, useTranslations } from 'next-intl';

import { Select } from '@/components/ui/Select';
import { useChangeLocale } from '@/features/profile/hooks/useChangeLocale';
import { localeLabels, locales, type Locale } from '@/i18n/config';

export function LanguageSwitcher() {
  const locale = useLocale() as Locale;
  const t = useTranslations('common');
  const changeLocale = useChangeLocale();

  return (
    <Select
      value={locale}
      onValueChange={(next) => changeLocale(next as Locale)}
      label={<span className="sr-only">{t('selectLanguage')}</span>}
      containerClassName="w-[140px]"
      options={locales.map((loc) => ({ value: loc, label: localeLabels[loc] }))}
    />
  );
}
