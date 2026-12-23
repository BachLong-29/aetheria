import { UserProfileModel } from '@/server/models/user-profile.model';
import { UserSettingModel } from '@/server/models/user-setting.model';
import { dayKeyIn } from '@/server/services/progress';
import { buildCalendar } from '@/server/services/schedule-engine';
import type { CalendarItem } from '@/types/calendar';
import type { DayCompleted } from '@/types/progress';

/**
 * Whether a day asks this of the user (the streak rule): events are reminders, and a task with
 * only an estimate has no session, so neither is owed.
 */
export const isOwed = (item: CalendarItem) =>
  item.sourceType !== 'event' && !(item.sourceType === 'task' && item.startTime === null);

/** How many things the day owed, if `sourceId` was one of them and none is left; else null. */
export function completedTotal(items: CalendarItem[], sourceId: string): number | null {
  const owed = items.filter(isOwed);
  if (!owed.some((item) => item.sourceId === sourceId)) return null;
  return owed.every((item) => item.status === 'done') ? owed.length : null;
}

/**
 * Called after something was ticked done: reports today as complete the one time it becomes so.
 * The claim on the profile is conditional, so two ticks or two devices get one answer. It only
 * decorates the response, so it never lets an error fail the tick.
 */
export async function checkDayComplete(
  userId: string,
  sourceId: string,
  itemDate?: string,
): Promise<DayCompleted | null> {
  try {
    const setting = await UserSettingModel.findOne({ userId }).select('timezone');
    const today = dayKeyIn(setting?.timezone || 'UTC');
    if (itemDate && itemDate !== today) return null;

    const total = completedTotal(await buildCalendar(userId, today, today), sourceId);
    if (total === null) return null;

    const claim = await UserProfileModel.updateOne(
      { userId, dayCelebrated: { $ne: today } },
      { $set: { dayCelebrated: today } },
    );
    return claim.modifiedCount === 1 ? { date: today, total } : null;
  } catch (error) {
    console.error('[day-complete]', error);
    return null;
  }
}
