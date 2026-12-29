import type { NextRequest } from 'next/server';

import { connectDB } from '@/libs/mongodb';
import { getAuthUser } from '@/server/helpers/get-auth-user';
import { claimGift } from '@/server/services/announcement';
import { asyncHandler, errorResponse, successResponse, unauthorizedResponse } from '@/server';

// POST /api/v1/announcement/claim
export const POST = asyncHandler(async (req: NextRequest) => {
  const user = getAuthUser(req);
  if (!user) return unauthorizedResponse();

  await connectDB();

  const result = await claimGift(user.sub);
  if (result === 'closed') return errorResponse('This gift is no longer open', 400);
  if (result === 'claimed') return errorResponse('This gift was already claimed', 409);

  return successResponse(null, 'Gift claimed');
});
