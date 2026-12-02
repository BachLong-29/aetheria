'use client';

import { useEffect } from 'react';
import { useLocale } from 'next-intl';

import { useChangeLocale } from '@/features/profile/hooks/useChangeLocale';
import { useProfile } from '@/features/profile/hooks/useProfile';
import { useUpdateLanguage } from '@/features/profile/hooks/useUpdateLanguage';
import { decideLanguageSync } from '@/i18n/language-sync';
import type { Locale } from '@/i18n/config';

const KEY = 'aetheria_language_synced';

/**
 * Applies the language saved on the account once per browser session, so the choice follows the
 * account across devices — the same job `ThemeSync` does for the theme. A change made by hand
 * afterwards is saved by `useChangeLocale` and is not undone here.
 *
 * Once per session is kept in `sessionStorage`, keyed by user: the page remounts when the locale
 * changes, and a flag held only in memory would let the old profile switch it straight back.
 */
export function LanguageSync() {
  const { data } = useProfile();
  const locale = useLocale() as Locale;
  const changeLocale = useChangeLocale();
  const { mutate: saveLanguage } = useUpdateLanguage();

  useEffect(() => {
    if (!data) return;
    const userId = data.profile.userId;
    let synced = false;
    try {
      synced = sessionStorage.getItem(KEY) === userId;
    } catch {
      // Storage can be blocked; fall through and sync, which is idempotent.
    }

    const action = decideLanguageSync({ saved: data.settings.language, current: locale, synced });
    if (action === 'none') return;
    try {
      sessionStorage.setItem(KEY, userId);
    } catch {
      // Same as above.
    }
    if (action === 'apply' && data.settings.language) changeLocale(data.settings.language);
    if (action === 'adopt') saveLanguage(locale);
    // Runs on the first profile of a session; a later change of `locale` must not retrigger it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  return null;
}
