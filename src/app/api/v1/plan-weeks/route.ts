import { z } from 'zod';
import type { NextRequest } from 'next/server';

import { connectDB } from '@/libs/mongodb';
import { getAuthUser } from '@/server/helpers/get-auth-user';
import { UserSettingModel } from '@/server/models/user-setting.model';
import { isWeekStartKey, PLANNED_WEEKS_LIMIT } from '@/server/services/plan-weeks';
import { asyncHandler, successResponse, unauthorizedResponse } from '@/server';
import { validateBody } from '@/server/validate';

const bodySchema = z.object({
  weekStart: z.string().refine(isWeekStartKey, 'weekStart must be a Monday as YYYY-MM-DD'),
  planned: z.boolean(),
});

// PUT /api/v1/plan-weeks — mark one week as planned, or take the mark off again.
// One element is added or removed, never the whole array, so two devices cannot overwrite
// each other's weeks.
export const PUT = asyncHandler(async (req: NextRequest) => {
  const user = getAuthUser(req);
  if (!user) return unauthorizedResponse();

  const { data, error } = await validateBody(req, bodySchema);
  if (error) return error;

  await connectDB();

  // Make sure the settings row exists; the updates below match an existing row only.
  await UserSettingModel.updateOne(
    { userId: user.sub },
    { $setOnInsert: { userId: user.sub } },
    { upsert: true },
  );

  if (data.planned) {
    // The `$ne` filter keeps a week already on the list from being added twice.
    await UserSettingModel.updateOne(
      { userId: user.sub, plannedWeeks: { $ne: data.weekStart } },
      {
        $push: {
          plannedWeeks: { $each: [data.weekStart], $sort: -1, $slice: PLANNED_WEEKS_LIMIT },
        },
      },
    );
  } else {
    await UserSettingModel.updateOne(
      { userId: user.sub },
      { $pull: { plannedWeeks: data.weekStart } },
    );
  }

  const settings = await UserSettingModel.findOne({ userId: user.sub }, { plannedWeeks: 1 }).lean();
  return successResponse(settings?.plannedWeeks ?? []);
});
