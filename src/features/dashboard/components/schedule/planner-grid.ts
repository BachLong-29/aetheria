import { parseLocalDate, toLocalDate } from '@/features/tasks/utils/date.utils';

/** Monday-first weeks covering the month of `dateISO`, padded with the neighbouring months. */
export function monthGrid(dateISO: string): string[][] {
  const date = parseLocalDate(dateISO);
  const year = date.getFullYear();
  const month = date.getMonth();
  const lead = (new Date(year, month, 1).getDay() + 6) % 7;
  const length = new Date(year, month + 1, 0).getDate();
  const weeks = Math.ceil((lead + length) / 7);

  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => toLocalDate(new Date(year, month, 1 - lead + w * 7 + d))),
  );
}

/** Same day in another month, clamped to that month's length (31 Jan + 1 → 28 Feb). */
export function shiftMonth(dateISO: string, delta: number): string {
  const date = parseLocalDate(dateISO);
  const year = date.getFullYear();
  const month = date.getMonth() + delta;
  const length = new Date(year, month + 1, 0).getDate();
  return toLocalDate(new Date(year, month, Math.min(date.getDate(), length)));
}
