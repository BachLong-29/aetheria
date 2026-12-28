import type { NextRequest } from 'next/server';

import { TOKEN_KEYS } from '@/constants/auth';
import { verifyAccessToken, type AccessTokenPayload } from '@/libs/jwt';

/**
 * Who is calling: the Bearer header (the app), or without one the httpOnly access cookie (the
 * web). The cookie is `SameSite=Strict`, so another site cannot make the browser send it.
 */
export function getAuthUser(req: NextRequest): AccessTokenPayload | null {
  const header = req.headers.get('authorization');
  const token = header
    ? header.startsWith('Bearer ')
      ? header.slice(7)
      : null
    : req.cookies.get(TOKEN_KEYS.ACCESS)?.value;
  if (!token) return null;

  try {
    return verifyAccessToken(token);
  } catch {
    return null;
  }
}
