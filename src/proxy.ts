import createMiddleware from 'next-intl/middleware';
import { type NextRequest, NextResponse } from 'next/server';

import { AUTH_ROUTES, PUBLIC_ROUTES, TOKEN_KEYS } from '@/constants/auth';
import { setAuthCookies } from '@/server/helpers/auth-cookies';
import { shouldTryRefresh } from '@/libs/auth/refresh-policy';
import { buildCsp } from '@/libs/security/csp';
import { routing } from '@/i18n/routing';

const handleI18n = createMiddleware(routing);

/**
 * Strip the locale prefix from a pathname to get the canonical route.
 * Only non-default locales have a URL prefix (localePrefix: 'as-needed').
 */
function stripLocalePrefix(pathname: string): string {
  for (const locale of routing.locales) {
    if (locale === routing.defaultLocale) continue;
    if (pathname.startsWith(`/${locale}/`)) return pathname.slice(`/${locale}`.length);
    if (pathname === `/${locale}`) return '/';
  }
  return pathname;
}

/**
 * Derive locale from the URL pathname.
 * Returns defaultLocale when the pathname has no explicit prefix.
 */
function getLocale(pathname: string): string {
  for (const locale of routing.locales) {
    if (locale === routing.defaultLocale) continue;
    if (pathname.startsWith(`/${locale}/`) || pathname === `/${locale}`) return locale;
  }
  return routing.defaultLocale;
}

function isProtectedRoute(pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return !(PUBLIC_ROUTES as readonly string[]).includes(path);
}

interface IssuedTokens {
  access: string;
  refresh: string;
}

const asCookies = ({ access, refresh }: IssuedTokens) => ({
  accessToken: access,
  refreshToken: refresh,
});

/**
 * Trade a refresh token for a new pair, or `null` if it is spent.
 *
 * The matcher below excludes `/api`, so this call does not come back through
 * here.
 */
async function refreshTokens(req: NextRequest, refreshToken: string): Promise<IssuedTokens | null> {
  try {
    const res = await fetch(new URL('/api/v1/auth/refresh', req.url), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) return null;

    const body = (await res.json()) as { data?: { accessToken?: string; refreshToken?: string } };
    const access = body.data?.accessToken;
    const refresh = body.data?.refreshToken;
    return access && refresh ? { access, refresh } : null;
  } catch {
    // A refresh that cannot be reached is not a reason to crash a navigation;
    // the caller falls through to the login redirect.
    return null;
  }
}

export default async function proxy(req: NextRequest): Promise<NextResponse> {
  const { pathname } = req.nextUrl;

  const cleanPathname = stripLocalePrefix(pathname);
  const locale = getLocale(pathname);
  const localePrefix = locale === routing.defaultLocale ? '' : `/${locale}`;
  let token = req.cookies.get(TOKEN_KEYS.ACCESS)?.value;
  let issued: IssuedTokens | null = null;

  // The access cookie carries a 15-minute Max-Age, so the browser drops it
  // while the refresh cookie lives on for days. This runs before any client
  // JavaScript, which means the axios interceptor that normally refreshes on a
  // 401 never gets a turn during a full-page navigation — without this, every
  // session ended at fifteen minutes on the first link clicked.
  const refreshToken = req.cookies.get(TOKEN_KEYS.REFRESH)?.value;
  if (shouldTryRefresh(cleanPathname, Boolean(token), Boolean(refreshToken))) {
    if (refreshToken) {
      issued = await refreshTokens(req, refreshToken);
      if (issued) {
        token = issued.access;
        // Also on the request, so this same render sees them — the protected
        // layout reads the access token from `cookies()` to build the session.
        req.cookies.set(TOKEN_KEYS.ACCESS, issued.access);
        req.cookies.set(TOKEN_KEYS.REFRESH, issued.refresh);
      }
    }
  }

  // Unauthenticated user hitting a protected route → redirect to login
  if (isProtectedRoute(cleanPathname) && !token) {
    const loginUrl = new URL(`${localePrefix}${AUTH_ROUTES.LOGIN}`, req.url);
    // Without the locale prefix: the login page pushes it back through the locale-aware router.
    loginUrl.searchParams.set('callbackUrl', `${cleanPathname}${req.nextUrl.search}`);
    return NextResponse.redirect(loginUrl);
  }

  // Authenticated user hitting the login page → redirect to dashboard. A session just renewed here
  // (`issued`) is written onto this redirect too, or it would be lost and traded again next hop.
  if (cleanPathname === AUTH_ROUTES.LOGIN && token) {
    const redirect = NextResponse.redirect(new URL(`${localePrefix}/dashboard`, req.url));
    if (issued) setAuthCookies(redirect, asCookies(issued));
    return redirect;
  }

  const csp = buildCsp({
    nonce: Buffer.from(crypto.randomUUID()).toString('base64'),
    isDev: process.env.NODE_ENV === 'development',
    apiUrl: process.env.NEXT_PUBLIC_API_URL,
  });
  // On the request too: Next reads the nonce from here to stamp its own scripts.
  req.headers.set('Content-Security-Policy', csp);

  // Delegate to next-intl for locale detection and routing
  const res = handleI18n(req);
  res.headers.set('Content-Security-Policy', csp);

  // Persist a refreshed pair to the browser, or it would be traded again on
  // every navigation for the rest of the fifteen minutes.
  if (issued) setAuthCookies(res, asCookies(issued));

  return res;
}

export const config = {
  matcher: ['/((?!api|_next|_vercel|.*\\..*).*)'],
};
