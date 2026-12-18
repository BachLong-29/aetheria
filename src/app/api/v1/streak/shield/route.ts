import type { NextRequest } from 'next/server';

import { STREAK_SHIELD_COST, STREAK_SHIELD_MAX } from '@/constants/streak';
import { connectDB } from '@/libs/mongodb';
import { getAuthUser } from '@/server/helpers/get-auth-user';
import { UserProfileModel } from '@/server/models/user-profile.model';
import { asyncHandler, createdResponse, errorResponse, unauthorizedResponse } from '@/server';

// POST /api/v1/streak/shield — spend coins on one Streak Shield.
//
// One conditional update: it only applies while there are enough coins and room for another
// shield, so two requests at once cannot overspend or go past the cap.
export const POST = asyncHandler(async (req: NextRequest) => {
  const user = getAuthUser(req);
  if (!user) return unauthorizedResponse();

  await connectDB();

  const bought = await UserProfileModel.findOneAndUpdate(
    {
      userId: user.sub,
      coins: { $gte: STREAK_SHIELD_COST },
      // Profiles from before shields existed have no field at all, and `$lt` skips those.
      $or: [{ streakShields: { $lt: STREAK_SHIELD_MAX } }, { streakShields: { $exists: false } }],
    },
    { $inc: { coins: -STREAK_SHIELD_COST, streakShields: 1 } },
    { new: true },
  );
  if (bought) {
    return createdResponse(
      { coins: bought.coins, streakShields: bought.streakShields },
      'Streak Shield bought',
    );
  }

  // Nothing matched; say which condition it was.
  const profile = await UserProfileModel.findOne({ userId: user.sub }).select(
    'coins streakShields',
  );
  if (profile && (profile.streakShields ?? 0) >= STREAK_SHIELD_MAX) {
    return errorResponse('You already hold the most Streak Shields', 409);
  }
  return errorResponse('Not enough coins', 402);
});
