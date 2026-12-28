import { clearAuthCookies } from '@/server/helpers/auth-cookies';
import { asyncHandler, successResponse } from '@/server';

// POST /api/v1/auth/logout — the web cannot delete httpOnly cookies itself.
export const POST = asyncHandler(async () => {
  const res = successResponse(null, 'Signed out');
  clearAuthCookies(res);
  return res;
});
