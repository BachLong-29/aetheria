import type { NextRequest } from 'next/server';

import { connectDB } from '@/libs/mongodb';
import { getAuthUser } from '@/server/helpers/get-auth-user';
import { getAnnouncement } from '@/server/services/announcement';
import { asyncHandler, successResponse, unauthorizedResponse } from '@/server';

// GET /api/v1/announcement
export const GET = asyncHandler(async (req: NextRequest) => {
  const user = getAuthUser(req);
  if (!user) return unauthorizedResponse();

  await connectDB();

  return successResponse(await getAnnouncement(user.sub));
});
