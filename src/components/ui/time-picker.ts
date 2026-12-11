/** Pure helpers for `TimePicker`: values are `HH:MM` strings, `''` for no time. */

export const HOURS = Array.from({ length: 24 }, (_, i) => i);
export const MINUTES = Array.from({ length: 60 }, (_, i) => i);

const pad = (n: number) => String(n).padStart(2, '0');

export function parseTime(value: string): { h: number; m: number } | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  return h <= 23 && m <= 59 ? { h, m } : null;
}

export function formatTime(h: number, m: number): string {
  return `${pad(h)}:${pad(m)}`;
}

/** `value` with the hour replaced; minute 00 when there was no time yet. */
export function withHour(value: string, h: number): string {
  return formatTime(h, parseTime(value)?.m ?? 0);
}

/** `value` with the minute replaced; `fallbackHour` when there was no time yet. */
export function withMinute(value: string, m: number, fallbackHour = 9): string {
  return formatTime(parseTime(value)?.h ?? fallbackHour, m);
}
