import { toLocalDate } from './date.utils';

/**
 * `YYYY-MM-DD` of the day `months` calendar months before `today`. When that month is shorter
 * the result lands on its last day (31 May − 3 months = 28 Feb), never rolls into the next one.
 */
export function monthsAgoKey(today: Date, months: number): string {
  const target = new Date(today.getFullYear(), today.getMonth() - months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(today.getDate(), lastDay));
  return toLocalDate(target);
}

/** How far back the "old tasks" filter reaches. */
export const OLD_TASK_MONTHS = 3;
