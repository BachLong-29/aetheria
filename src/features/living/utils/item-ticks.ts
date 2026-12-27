import type { CalendarItem, Task } from '@/types';

/** What was ticked here, over what the calendar last said, by `tickKey`. */
export type Ticks = Readonly<Record<string, boolean>>;

/**
 * What one tick covers: the server keeps one answer per source and day, so the two times of a habit
 * (or two sessions of a task) on the same day are done together.
 */
export const tickKey = (item: CalendarItem) => `${item.sourceType}:${item.sourceId}:${item.date}`;

export function withTicks(items: readonly CalendarItem[], ticks: Ticks): readonly CalendarItem[] {
  if (Object.keys(ticks).length === 0) return items;
  return items.map((item) => {
    const done = ticks[tickKey(item)];
    if (done === undefined || done === (item.status === 'done')) return item;
    return { ...item, status: done ? 'done' : 'planned' };
  });
}

/** Such a task is ticked a day at a time through its logs, not by its status. */
export function isMultiDayTask({ startDate, endDate }: Pick<Task, 'startDate' | 'endDate'>) {
  return !!startDate && !!endDate && endDate.slice(0, 10) > startDate.slice(0, 10);
}
