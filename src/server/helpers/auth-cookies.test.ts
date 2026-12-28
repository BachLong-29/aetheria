import { NextRequest } from 'next/server';

import { signAccessToken, signRefreshToken } from '../../libs/jwt';
import { POST as refresh } from '../../app/api/v1/auth/refresh/route';
import { POST as logout } from '../../app/api/v1/auth/logout/route';
import { signedIn } from './auth-cookies';
import { getAuthUser } from './get-auth-user';

jest.mock('../../libs/mongodb', () => ({ connectDB: jest.fn() }));
jest.mock('../models/user.model', () => ({
  UserModel: {
    findById: async (id: string) => ({
      _id: { toString: () => id },
      email: 'a@b.c',
      role: 'user',
    }),
  },
}));

const session = {
  user: { id: 'u1' },
  tokens: { accessToken: 'ACCESS', refreshToken: 'REFRESH' },
};

const request = (headers: Record<string, string> = {}, body?: unknown) =>
  new NextRequest('http://localhost/api', {
    method: 'POST',
    headers,
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

const cookiesOf = (res: Response) => res.headers.getSetCookie();
const ctx = { params: Promise.resolve({}) };

describe('signing in', () => {
  it('gives the web httpOnly cookies and no token in the body', async () => {
    const res = signedIn(request({ 'x-auth-mode': 'cookie' }), session, 'ok');
    const body = await res.json();
    expect(body.data).toEqual({ user: { id: 'u1' } });
    expect(cookiesOf(res)).toHaveLength(2);
    for (const cookie of cookiesOf(res)) {
      expect(cookie).toContain('HttpOnly');
      expect(cookie).toMatch(/SameSite=strict/i);
    }
  });

  it('gives the app the tokens and sets no cookie', async () => {
    const res = signedIn(request(), session, 'ok');
    expect((await res.json()).data.tokens.accessToken).toBe('ACCESS');
    expect(cookiesOf(res)).toHaveLength(0);
  });
});

describe('refreshing', () => {
  const token = () => signRefreshToken({ sub: 'u1' });

  it('never puts tokens in the body when the refresh token came from a cookie', async () => {
    // No mode header: a script on the page could leave it out.
    const res = await refresh(request({ cookie: `refresh_token=${token()}` }), ctx);
    expect(res.status).toBe(200);
    expect(JSON.stringify(await res.json())).not.toContain('eyJ');
    expect(cookiesOf(res).join()).toContain('access_token=eyJ');
  });

  it('answers the app with a new pair', async () => {
    const res = await refresh(request({}, { refreshToken: token() }), ctx);
    expect((await res.json()).data.accessToken).toMatch(/^eyJ/);
    expect(cookiesOf(res)).toHaveLength(0);
  });

  it('refuses with no token at all', async () => {
    expect((await refresh(request(), ctx)).status).toBe(401);
  });
});

it('logout expires both cookies', async () => {
  const cookies = cookiesOf(await logout(request(), ctx));
  expect(cookies).toHaveLength(2);
  for (const cookie of cookies) expect(cookie).toMatch(/Max-Age=0/);
});

describe('getAuthUser', () => {
  const access = () => signAccessToken({ sub: 'u1', email: 'a@b.c', role: 'user' });

  it('reads the Bearer header, or the cookie without one', () => {
    expect(getAuthUser(request({ authorization: `Bearer ${access()}` }))?.sub).toBe('u1');
    expect(getAuthUser(request({ cookie: `access_token=${access()}` }))?.sub).toBe('u1');
    expect(getAuthUser(request())).toBeNull();
  });

  it('does not fall back to the cookie when the header is wrong', () => {
    const headers = { authorization: 'Bearer nope', cookie: `access_token=${access()}` };
    expect(getAuthUser(request(headers))).toBeNull();
  });
});
