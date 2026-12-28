import { TOKEN_KEYS } from '@/constants/auth';
import { connectDB } from '@/libs/mongodb';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '@/libs/jwt';
import { setAuthCookies } from '@/server/helpers/auth-cookies';
import { UserModel } from '@/server/models/user.model';
import { asyncHandler, successResponse, unauthorizedResponse } from '@/server';

// POST /api/v1/auth/refresh — a new pair. The app sends its refresh token in the body and gets
// the pair back. The web sends nothing: its token is in a cookie, and so is the answer.
export const POST = asyncHandler(async (req) => {
  const body = (await req.json().catch(() => null)) as { refreshToken?: unknown } | null;
  const fromBody = typeof body?.refreshToken === 'string' ? body.refreshToken : null;
  const given = fromBody ?? req.cookies.get(TOKEN_KEYS.REFRESH)?.value;
  if (!given) return unauthorizedResponse('Refresh token is required');

  let payload;
  try {
    payload = verifyRefreshToken(given);
  } catch {
    return unauthorizedResponse('Invalid or expired refresh token');
  }

  await connectDB();

  const user = await UserModel.findById(payload.sub);
  if (!user) return unauthorizedResponse('User not found');

  const tokens = {
    accessToken: signAccessToken({
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
    }),
    refreshToken: signRefreshToken({ sub: user._id.toString() }),
  };

  if (fromBody) return successResponse(tokens, 'Token refreshed');

  // Decided by where the token came from, not by a header a script could leave out.
  const res = successResponse(null, 'Token refreshed');
  setAuthCookies(res, tokens);
  return res;
});
