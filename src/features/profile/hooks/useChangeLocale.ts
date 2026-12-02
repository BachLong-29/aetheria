'use client';

import { usePathname, useRouter } from '@/i18n/navigation';
import type { Locale } from '@/i18n/config';

import { useUpdateLanguage } from './useUpdateLanguage';

/**
 * Switches the page to another language and remembers it on the account. For the signed-in app;
 * the public landing page has no account to save to and uses the router on its own.
 */
export function useChangeLocale() {
  const router = useRouter();
  const pathname = usePathname();
  const { mutate: saveLanguage } = useUpdateLanguage();

  return (locale: Locale) => {
    saveLanguage(locale);
    router.replace(pathname, { locale });
  };
}
