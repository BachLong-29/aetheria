import type { NextRequest } from 'next/server';

import { connectDB } from '@/libs/mongodb';
import { getAuthUser } from '@/server/helpers/get-auth-user';
import { UserModel } from '@/server/models/user.model';
import { asyncHandler, successResponse, unauthorizedResponse } from '@/server';

export const GET = asyncHandler(async (req: NextRequest) => {
  const payload = getAuthUser(req);
  if (!payload) return unauthorizedResponse();

  await connectDB();

  const user = await UserModel.findById(payload.sub).select('-password');
  if (!user) return unauthorizedResponse('User not found');

  return successResponse({
    id: user._id.toString(),
    email: user.email,
    name: user.name,
    role: user.role,
    avatar: user.avatar,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  });
});
