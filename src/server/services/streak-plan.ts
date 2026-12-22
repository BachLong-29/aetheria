/**
 * Local hour of the next day from which yesterday is settled whatever its state. Until then the
 * user can still tick yesterday's work, so a task finished a little late is not punished; a day
 * already fully done is settled at once (see `canSettle`).
 */
export const GRACE_HOUR = 12;

/** `none`: nothing was asked of the day · `done`: all of it finished · `incomplete`: some left. */
export type DayState = 'none' | 'done' | 'incomplete';

export const shiftDay = (day: string, by: number): string =>
  new Date(new Date(`${day}T00:00:00Z`).getTime() + by * 86_400_000).toISOString().slice(0, 10);

/** What a day with `total` things on it and `left` of them unfinished comes to. */
export function stateOf(total: number, left: number): DayState {
  if (total === 0) return 'none';
  return left > 0 ? 'incomplete' : 'done';
}

export interface PendingDay {
  /** The one day to settle: yesterday, because today is still running. */
  day: string;
  /** Days before it were never settled; they are not counted back, the streak starts over. */
  gap: boolean;
}

/**
 * The day waiting to be settled, or null when yesterday is already done. A profile never
 * settled starts from the day it was created. Only yesterday is ever named: older days are not
 * counted back.
 */
export function pendingDay(input: {
  today: string;
  lastActiveDay?: string;
  createdDay: string;
}): PendingDay | null {
  const yesterday = shiftDay(input.today, -1);
  const settled = input.lastActiveDay ?? shiftDay(input.createdDay, -1);
  if (settled >= yesterday) return null;
  return { day: yesterday, gap: settled < shiftDay(yesterday, -1) };
}

/**
 * Whether the pending day can be settled now. Once the grace hour of today has passed it always
 * can. Before that only a day already fully done can: there is nothing left to wait for, so the
 * +1 does not have to sit until noon. A day with work left (or none planned) waits, so a task
 * finished late is not punished.
 */
export function canSettle(input: { hour: number; state: DayState }): boolean {
  return input.hour >= GRACE_HOUR || input.state === 'done';
}

/**
 * The day to check for a "finish it before the deadline" reminder, or null. Only while the
 * grace window is open, only once per day, and only when there is a streak or a shield to lose.
 */
export function planWarn(input: {
  today: string;
  hour: number;
  lastActiveDay?: string;
  createdDay: string;
  streak: number;
  shields: number;
  warnDay?: string;
}): string | null {
  if (input.hour >= GRACE_HOUR) return null;
  const pending = pendingDay(input);
  if (!pending || pending.gap || input.warnDay === pending.day) return null;
  if (input.streak <= 0 && input.shields <= 0) return null;
  return pending.day;
}

export interface SettleResult {
  streak: number;
  shields: number;
  shieldUsed: boolean;
}

/**
 * What one finished day does to the streak: +1 when everything was done, 0 when anything was
 * left (or nothing was planned), unless a shield is there to take the hit. After a gap the
 * streak starts over from 0 and no shield applies; a shield is never spent where there is no
 * streak to keep.
 */
export function settleDay(input: {
  streak: number;
  shields: number;
  gap: boolean;
  state: DayState;
}): SettleResult {
  const base = input.gap ? 0 : input.streak;
  if (input.state === 'done') {
    return { streak: base + 1, shields: input.shields, shieldUsed: false };
  }
  if (!input.gap && base > 0 && input.shields > 0) {
    return { streak: base, shields: input.shields - 1, shieldUsed: true };
  }
  return { streak: 0, shields: input.shields, shieldUsed: false };
}

export interface BatchReport {
  ok: number;
  failed: number;
  /** Items never started because the deadline passed; the next run picks them up. */
  skipped: number;
}

/**
 * Runs `work` over `items`, `size` at a time. A failing item is counted and reported through
 * `onError`, never thrown, so one bad item cannot stop the rest. No new batch starts once
 * `now()` reaches `deadline`.
 */
export async function runBatches<T>(
  items: readonly T[],
  size: number,
  deadline: number,
  work: (item: T) => Promise<unknown>,
  now: () => number = Date.now,
  onError?: (item: T, reason: unknown) => void,
): Promise<BatchReport> {
  const report: BatchReport = { ok: 0, failed: 0, skipped: 0 };
  for (let i = 0; i < items.length; i += size) {
    if (now() >= deadline) {
      report.skipped = items.length - i;
      break;
    }
    const batch = items.slice(i, i + size);
    const results = await Promise.allSettled(batch.map((item) => work(item)));
    results.forEach((r, idx) => {
      if (r.status === 'fulfilled') report.ok += 1;
      else {
        report.failed += 1;
        onError?.(batch[idx] as T, r.reason);
      }
    });
  }
  return report;
}
