import type { NextRequest, NextResponse } from 'next/server';

import { AUTH_MODE_HEADER, TOKEN_KEYS, TOKEN_MAX_AGE } from '@/constants/auth';
import { successResponse } from '@/server/response';

interface Tokens {
  accessToken: string;
  refreshToken: string;
}

/** `httpOnly`, so a script injected into the page cannot read the tokens. */
const baseOptions = () => ({
  path: '/',
  httpOnly: true,
  sameSite: 'strict' as const,
  secure: process.env.NODE_ENV === 'production',
});

export function setAuthCookies(res: NextResponse, tokens: Tokens) {
  const base = baseOptions();
  res.cookies.set(TOKEN_KEYS.ACCESS, tokens.accessToken, {
    ...base,
    maxAge: TOKEN_MAX_AGE.ACCESS,
  });
  res.cookies.set(TOKEN_KEYS.REFRESH, tokens.refreshToken, {
    ...base,
    maxAge: TOKEN_MAX_AGE.REFRESH,
  });
}

export function clearAuthCookies(res: NextResponse) {
  for (const name of [TOKEN_KEYS.ACCESS, TOKEN_KEYS.REFRESH]) {
    res.cookies.set(name, '', { ...baseOptions(), maxAge: 0 });
  }
}

/**
 * Answers a sign-in. The web asks for cookies and gets no token in the body, where a script
 * could read it; the app gets the tokens and keeps them itself.
 */
export function signedIn<U>(
  req: NextRequest,
  session: { user: U; tokens: Tokens },
  message: string,
  status = 200,
) {
  if (req.headers.get(AUTH_MODE_HEADER) !== 'cookie') {
    return successResponse(session, message, undefined, status);
  }
  const res = successResponse({ user: session.user }, message, undefined, status);
  setAuthCookies(res, session.tokens);
  return res;
}
