import mongoose from 'mongoose';
import { z } from 'zod';
import type { NextRequest } from 'next/server';

import { connectDB } from '@/libs/mongodb';
import { getAuthUser } from '@/server/helpers/get-auth-user';
import { ScheduleBlockModel } from '@/server/models/schedule-block.model';
import { TaskLogModel } from '@/server/models/task-log.model';
import { TaskModel } from '@/server/models/task.model';
import { asyncHandler, successResponse, unauthorizedResponse } from '@/server';
import { validateBody } from '@/server/validate';

const MAX_IDS = 100;

const bodySchema = z.object({
  ids: z
    .array(z.string().refine((id) => mongoose.isValidObjectId(id), 'Invalid task id'))
    .min(1)
    .max(MAX_IDS),
});

/**
 * POST /api/v1/tasks/bulk-delete  { ids }
 *
 * Permanently deletes the caller's tasks — unlike `DELETE /tasks/:id`, which only hides one.
 * Ids that are not the caller's, or no longer exist, are skipped; `deleted` is what went.
 */
export const POST = asyncHandler(async (req: NextRequest) => {
  const user = getAuthUser(req);
  if (!user) return unauthorizedResponse();

  const { data, error } = await validateBody(req, bodySchema);
  if (error) return error;

  await connectDB();

  // Only ids that are really this user's: everything below is scoped to them.
  const owned = await TaskModel.find({ _id: { $in: data.ids }, userId: user.sub }).distinct('_id');
  if (owned.length === 0) return successResponse({ deleted: 0 }, 'No tasks deleted');

  await Promise.all([
    ScheduleBlockModel.deleteMany({
      userId: user.sub,
      sourceType: 'task',
      sourceId: { $in: owned },
    }),
    TaskLogModel.deleteMany({ userId: user.sub, taskId: { $in: owned } }),
    // Other tasks must not keep waiting on something that no longer exists.
    TaskModel.updateMany(
      { userId: user.sub, dependencies: { $in: owned } },
      { $pull: { dependencies: { $in: owned } } },
    ),
  ]);
  const { deletedCount } = await TaskModel.deleteMany({ _id: { $in: owned }, userId: user.sub });

  return successResponse({ deleted: deletedCount }, 'Tasks deleted');
});
