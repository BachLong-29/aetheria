import { computeCapacity } from '@/server/services/schedule-insights';
import type { CalendarItem } from '@/types';
import type { CapacityStatus } from '@/types/calendar-insights';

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

/** Most dots a day chip shows; what is over that is counted beside them as "+N". */
export const MAX_DOTS = 4;

/**
 * The dots under a day chip: one per item that can be ticked off, capped at `MAX_DOTS`, how many
 * of those are done, and how many items did not get a dot. On a capped day the dots are all
 * filled only when everything is done, so a day with work left never looks finished. Events are
 * left out — they never clear, so they are not progress.
 */
export function dayDots(
  items: readonly CalendarItem[],
  date: string,
): { total: number; done: number; extra: number } {
  const list = items.filter((i) => i.date === date && i.sourceType !== 'event');
  const total = Math.min(list.length, MAX_DOTS);
  const finished = list.filter((i) => i.status === 'done').length;
  const done = finished === list.length ? total : Math.min(finished, total - 1);
  return { total, done, extra: list.length - total };
}

/** Which kinds of item the schedule's display menu has switched on. */
export interface ShownKinds {
  tasks: boolean;
  quests: boolean;
  habits: boolean;
  events: boolean;
}

export interface DayLoad {
  planned: number;
  capacity: number;
  status: CapacityStatus;
  /** Part of `planned` that comes from events that take time. */
  eventMinutes: number;
}

/**
 * Minutes on the clock for `date` against the daily capacity — the server's own `computeCapacity`
 * (the same one behind the overload notice), fed only the kinds the display menu leaves on, so the
 * number matches what the list under it shows.
 */
export function dayLoad(
  items: readonly CalendarItem[],
  date: string,
  capacity: number,
  shown: ShownKinds,
): DayLoad {
  const visible = items.filter((i) => {
    if (i.sourceType === 'task') return shown.tasks;
    if (i.sourceType === 'quest') return shown.quests;
    if (i.sourceType === 'habit') return shown.habits;
    return shown.events;
  });
  const day = computeCapacity(visible, [date], capacity)[0];
  // Same rule as `computeCapacity`: on the clock, with a length, and not switched to "free".
  const eventMinutes = visible
    .filter(
      (i) =>
        i.date === date &&
        i.sourceType === 'event' &&
        i.startTime !== null &&
        i.duration > 0 &&
        i.meta?.busy !== false,
    )
    .reduce((sum, i) => sum + i.duration, 0);
  return {
    planned: day?.plannedMinutes ?? 0,
    capacity,
    status: day?.status ?? 'normal',
    eventMinutes,
  };
}

/** "90" → "1h 30m", "60" → "1h", "45" → "45m". */
export function formatHours(minutes: number): string {
  const safe = Math.max(0, minutes);
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/** "Wed, Dec 2, 2026" — the picked day, read as local time so it never lands a day early. */
export function dayLabel(date: string): string {
  const [y = 1970, m = 1, d = 1] = parts(date);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
