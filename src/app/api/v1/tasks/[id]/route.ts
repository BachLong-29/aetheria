import { z } from 'zod';
import type { NextRequest } from 'next/server';

import { connectDB } from '@/libs/mongodb';
import { getAuthUser } from '@/server/helpers/get-auth-user';
import { setTaskBlocksDone } from '@/server/helpers/schedule-block.helpers';
import { releaseUploads } from '@/server/helpers/upload-cleanup';
import { ScheduleBlockModel } from '@/server/models/schedule-block.model';
import { TaskModel } from '@/server/models/task.model';
import { checkDayComplete } from '@/server/services/day-complete';
import { awardProgress, todayKey } from '@/server/services/progress';
import {
  asyncHandler,
  errorResponse,
  notFoundResponse,
  successResponse,
  unauthorizedResponse,
} from '@/server';
import { validateBody } from '@/server/validate';
import { TASK_COINS, TASK_XP } from '@/constants/progress';
import type { Task } from '@/types/task';
import type { ITask } from '@/server/models/task.model';

const TASK_COLORS = ['gold', 'mint', 'violet', 'cyan', 'rose', 'amber', 'blue'] as const;
const TASK_STATUSES = ['todo', 'in_progress', 'pending', 'waiting', 'done'] as const;

const dateField = z
  .string()
  .datetime({ offset: true })
  .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/));

const updateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  note: z.string().max(500).optional().nullable(),
  tagId: z.string().min(1).optional(),
  color: z.enum(TASK_COLORS).optional(),
  icon: z.string().min(1).optional(),
  status: z.enum(TASK_STATUSES).optional(),
  duration: z.number().int().min(1).max(1440).optional().nullable(),
  startDate: dateField.optional().nullable(),
  endDate: dateField.optional().nullable(),
  dependencies: z.array(z.string()).optional(),
  active: z.boolean().optional(),
  attachments: z.array(z.string().url()).max(3).optional(),
  deferReason: z.string().max(200).optional().nullable(),
  /** null detaches the task from its project */
  projectId: z.string().optional().nullable(),
});

function serialize(t: ITask): Task {
  return {
    id: t._id.toString(),
    userId: t.userId.toString(),
    name: t.name,
    note: t.note,
    tagId: t.tagId,
    color: t.color,
    icon: t.icon,
    status: t.status,
    duration: t.duration,
    startDate: t.startDate?.toISOString().substring(0, 10),
    endDate: t.endDate?.toISOString().substring(0, 10),
    deferReason: t.deferReason,
    projectId: t.projectId?.toString(),
    attachments: t.attachments ?? [],
    dependencies: t.dependencies.map((d) => d.toString()),
    active: t.active,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  };
}

// GET /api/v1/tasks/:id — returns the task regardless of active status
export const GET = asyncHandler(async (req: NextRequest, ctx) => {
  const user = getAuthUser(req);
  if (!user) return unauthorizedResponse();

  const { id } = await ctx.params;

  await connectDB();

  const task = await TaskModel.findOne({ _id: id, userId: user.sub });
  if (!task) return notFoundResponse('Task not found');

  return successResponse(serialize(task));
});

// PATCH /api/v1/tasks/:id
export const PATCH = asyncHandler(async (req: NextRequest, ctx) => {
  const user = getAuthUser(req);
  if (!user) return unauthorizedResponse();

  const { id } = await ctx.params;

  const { data, error } = await validateBody(req, updateSchema);
  if (error) return error;

  await connectDB();

  // Separate fields to $set vs $unset (null = remove the field)
  const setData: Record<string, unknown> = {};
  const unsetData: Record<string, 1> = {};

  // Scalar fields — copy non-null values to $set, null values to $unset
  const { startDate, endDate, duration, ...rest } = data;
  for (const [key, val] of Object.entries(rest)) {
    if (val === null) unsetData[key] = 1;
    else if (val !== undefined) setData[key] = val;
  }

  if (startDate === null) unsetData.startDate = 1;
  else if (startDate) setData.startDate = new Date(startDate);

  if (endDate === null) unsetData.endDate = 1;
  else if (endDate) setData.endDate = new Date(endDate);

  if (duration === null) unsetData.duration = 1;
  else if (duration !== undefined) setData.duration = duration;

  // The range is judged on what the task will hold afterwards, so moving only one end counts.
  if (startDate || endDate) {
    const current = await TaskModel.findOne({ _id: id, userId: user.sub }).select(
      'startDate endDate',
    );
    if (current) {
      const nextStart =
        startDate === null ? undefined : startDate ? new Date(startDate) : current.startDate;
      const nextEnd = endDate === null ? undefined : endDate ? new Date(endDate) : current.endDate;
      if (nextStart && nextEnd && nextEnd < nextStart) {
        return errorResponse('endDate must be on or after startDate', 400);
      }
    }
  }

  const updateOp: Record<string, unknown> = {};
  if (Object.keys(setData).length > 0) updateOp.$set = setData;
  if (Object.keys(unsetData).length > 0) updateOp.$unset = unsetData;

  // Images the edit may drop, read before they are overwritten.
  const before =
    data.attachments !== undefined || data.icon !== undefined
      ? await TaskModel.findOne({ _id: id, userId: user.sub }).select('icon attachments').lean()
      : null;

  const task = await TaskModel.findOneAndUpdate({ _id: id, userId: user.sub }, updateOp, {
    new: true,
  });

  if (!task) return notFoundResponse('Task not found');

  if (before) {
    await releaseUploads(user.sub, [
      ...(data.attachments !== undefined ? (before.attachments ?? []) : []),
      ...(data.icon !== undefined ? [before.icon] : []),
    ]);
  }

  // Archiving hides the task just as DELETE does, so its sessions go with it: left behind they
  // keep taking up time in the planner. Reopening starts without sessions; the user re-plans.
  if (data.active === false) {
    await ScheduleBlockModel.deleteMany({
      userId: user.sub,
      sourceType: 'task',
      sourceId: task._id,
    });
  }

  // A multi-day task is ticked a day at a time through its logs, which mark that day's
  // sessions; only a single-day task's status stands for all of its sessions.
  const multiDay = !!task.startDate && !!task.endDate && task.endDate > task.startDate;
  if (data.status !== undefined && !multiDay) {
    await setTaskBlocksDone(user.sub, task._id, data.status === 'done');
  }

  // The ledger makes finishing pay once a day however many times the status flips.
  const reward =
    data.status === 'done'
      ? await awardProgress(user.sub, {
          kind: 'task',
          refId: task._id.toString(),
          date: todayKey(),
          xp: TASK_XP,
          coins: TASK_COINS,
        })
      : null;

  const dayCompleted =
    data.status === 'done' ? await checkDayComplete(user.sub, task._id.toString()) : null;

  return successResponse(
    { ...serialize(task), ...(reward && { reward }), ...(dayCompleted && { dayCompleted }) },
    'Task updated',
  );
});

// DELETE /api/v1/tasks/:id
export const DELETE = asyncHandler(async (req: NextRequest, ctx) => {
  const user = getAuthUser(req);
  if (!user) return unauthorizedResponse();

  const { id } = await ctx.params;

  await connectDB();

  const task = await TaskModel.findOneAndUpdate(
    { _id: id, userId: user.sub },
    { active: false },
    { new: true },
  );

  if (!task) return notFoundResponse('Task not found');

  // Cascade: drop scheduling blocks tied to this task
  await ScheduleBlockModel.deleteMany({ userId: user.sub, sourceType: 'task', sourceId: id });

  return successResponse(null, 'Task deleted');
});
