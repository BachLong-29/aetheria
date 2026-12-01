import { AUTH_ROUTES, PUBLIC_ROUTES } from '@/constants/auth';

function trimSlash(path: string): string {
  return path.length > 1 ? path.replace(/\/+$/, '') : path;
}

/**
 * Whether a request should trade its refresh cookie for a new pair before anything else.
 *
 * The access cookie lives 15 minutes and the refresh cookie 7 days, so a user who comes back
 * after an hour has only the second. Protected pages need a session, so they refresh. `/login`
 * does too: it is the page a returning user lands on (a bookmark, the landing page's button), and
 * showing the form to someone whose session is still good reads as being logged out. The other
 * public pages need nothing from a session, so they are left alone.
 */
export function shouldTryRefresh(
  pathname: string,
  hasAccess: boolean,
  hasRefresh: boolean,
): boolean {
  if (hasAccess || !hasRefresh) return false;
  const path = trimSlash(pathname);
  if (path === AUTH_ROUTES.LOGIN) return true;
  return !(PUBLIC_ROUTES as readonly string[]).includes(path);
}
