/** Weeks kept in `UserSetting.plannedWeeks`, newest first; older ones fall off. */
export const PLANNED_WEEKS_LIMIT = 26;

/** Whether `key` is a real `YYYY-MM-DD` day that falls on a Monday, the start of a plan week. */
export function isWeekStartKey(key: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const [y = 0, m = 0, d = 0] = key.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  const real =
    date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
  return real && date.getUTCDay() === 1;
}
