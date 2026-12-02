import { locales, type Locale } from './config';

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (locales as readonly string[]).includes(value);
}

/**
 * What to do with the account's saved language when a signed-in page loads:
 * - `apply`: the account has one and the page shows another, so switch to it;
 * - `adopt`: the account has none (or an unsupported one), so keep what the page shows — likely
 *   picked before signing in — and save it;
 * - `none`: nothing to do, or this session has already synced and a later manual change must stand.
 */
export function decideLanguageSync(input: {
  saved: unknown;
  current: Locale;
  synced: boolean;
}): 'apply' | 'adopt' | 'none' {
  if (input.synced) return 'none';
  if (!isLocale(input.saved)) return 'adopt';
  return input.saved === input.current ? 'none' : 'apply';
}
