import { parseLocalDate, toLocalDate } from './date.utils';
import { monthsAgoKey, OLD_TASK_MONTHS } from './old-tasks';

/** Inclusive `YYYY-MM-DD` bounds; `null` leaves that side open. */
export interface DateRange {
  from: string | null;
  to: string | null;
}

export type RangePreset = 'thisWeek' | 'thisMonth' | 'older';

export const EMPTY_RANGE: DateRange = { from: null, to: null };

export function isRangeEmpty(range: DateRange): boolean {
  return range.from === null && range.to === null;
}

export function addDaysKey(key: string, days: number): string {
  const d = parseLocalDate(key);
  d.setDate(d.getDate() + days);
  return toLocalDate(d);
}

/** The range a quick chip stands for, relative to `today`. Weeks start on Monday. */
export function presetRange(preset: RangePreset, today: Date): DateRange {
  const day = toLocalDate(today);
  switch (preset) {
    case 'thisWeek': {
      const mondayOffset = -((today.getDay() + 6) % 7);
      const monday = addDaysKey(day, mondayOffset);
      return { from: monday, to: addDaysKey(monday, 6) };
    }
    case 'thisMonth':
      return {
        from: toLocalDate(new Date(today.getFullYear(), today.getMonth(), 1)),
        to: toLocalDate(new Date(today.getFullYear(), today.getMonth() + 1, 0)),
      };
    case 'older':
      // Started before the 3-month mark: the cutoff day itself is not "older".
      return { from: null, to: addDaysKey(monthsAgoKey(today, OLD_TASK_MONTHS), -1) };
  }
}

const PRESETS: RangePreset[] = ['thisWeek', 'thisMonth', 'older'];

/** Which chip the range equals, if any — so a chip lights up even when set by hand. */
export function matchPreset(range: DateRange, today: Date): RangePreset | null {
  if (isRangeEmpty(range)) return null;
  return (
    PRESETS.find((p) => {
      const r = presetRange(p, today);
      return r.from === range.from && r.to === range.to;
    }) ?? null
  );
}

/** Set the start; an end that would now fall before it moves up to meet it. */
export function withFrom(range: DateRange, from: string | null): DateRange {
  const to = from && range.to && range.to < from ? from : range.to;
  return { from, to };
}

/** Set the end; a start that would now fall after it moves back to meet it. */
export function withTo(range: DateRange, to: string | null): DateRange {
  const from = to && range.from && range.from > to ? to : range.from;
  return { from, to };
}
