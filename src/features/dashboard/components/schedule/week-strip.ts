import type { CalendarItem } from '@/types';

function parts(date: string): [number, number, number] {
  const [y = 1970, m = 1, d = 1] = date.split('-').map(Number);
  return [y, m, d];
}

function format(d: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

/** `date` (`YYYY-MM-DD`) moved by whole days, in local time so a DST change cannot skip or repeat one. */
export function shiftDay(date: string, days: number): string {
  const [y, m, d] = parts(date);
  return format(new Date(y, m - 1, d + days));
}

/** The seven `YYYY-MM-DD` days of the week that starts on `weekStart` (a Monday). */
export function weekDaysOf(weekStart: string): string[] {
  return Array.from({ length: 7 }, (_, i) => shiftDay(weekStart, i));
}

/** Most dots a day chip shows; the rest of a busy day is not counted in the strip. */
export const MAX_DOTS = 4;

/**
 * The dots under a day chip: one per item that can be ticked off, capped at `MAX_DOTS`, and how
 * many of those are done. Events are left out — they never clear, so they are not progress.
 */
export function dayDots(
  items: readonly CalendarItem[],
  date: string,
): { total: number; done: number } {
  const list = items.filter((i) => i.date === date && i.sourceType !== 'event');
  const total = Math.min(list.length, MAX_DOTS);
  const done = Math.min(list.filter((i) => i.status === 'done').length, total);
  return { total, done };
}
