import { shiftDay } from '../components/schedule/week-strip';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Whether `date` falls in the seven days that start on `weekStart` (both `YYYY-MM-DD`). */
export function isInWeek(date: string, weekStart: string): boolean {
  if (!DATE_RE.test(date) || !DATE_RE.test(weekStart)) return false;
  // `YYYY-MM-DD` strings sort like dates, so comparing them is exact.
  return date >= weekStart && date <= shiftDay(weekStart, 6);
}

/** The items that belong to `date`, in their original order. */
export function pickDay<T>(items: readonly T[], date: string, dateOf: (item: T) => string): T[] {
  return items.filter((item) => dateOf(item) === date);
}
