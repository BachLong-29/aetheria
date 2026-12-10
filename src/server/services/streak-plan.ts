/** Days looked back in one go; a longer silence is read as a broken streak. */
export const MAX_SCAN_DAYS = 62;

/** `none`: nothing was asked of the day · `done`: all of it finished · `incomplete`: some left. */
export type DayState = 'none' | 'done' | 'incomplete';

export const shiftDay = (day: string, by: number): string =>
  new Date(new Date(`${day}T00:00:00Z`).getTime() + by * 86_400_000).toISOString().slice(0, 10);

export interface SettlePlan {
  /** First day to settle. */
  from: string;
  /** Last day to settle: yesterday, because today is still running. */
  to: string;
  /** Streak to start folding from (0 when the silence was too long to scan). */
  streak: number;
}

/**
 * Which finished days still have to be folded into a streak, or null when there is none.
 * A profile never settled starts from the day it was created. Today is never part of it.
 */
export function planSettle(input: {
  today: string;
  lastActiveDay?: string;
  createdDay: string;
  streak: number;
}): SettlePlan | null {
  const yesterday = shiftDay(input.today, -1);
  const settled = input.lastActiveDay ?? shiftDay(input.createdDay, -1);
  if (settled >= yesterday) return null;

  let from = shiftDay(settled, 1);
  let streak = input.streak;
  const earliest = shiftDay(yesterday, 1 - MAX_SCAN_DAYS);
  if (from < earliest) {
    streak = 0;
    from = earliest;
  }
  return { from, to: yesterday, streak };
}

/** Folds the days oldest first: +1 for a finished day, 0 for one with work left, else unchanged. */
export function foldStreak(
  streak: number,
  from: string,
  to: string,
  states: Map<string, DayState>,
): number {
  let result = streak;
  for (let day = from; day <= to; day = shiftDay(day, 1)) {
    const state = states.get(day);
    if (state === 'incomplete') result = 0;
    else if (state === 'done') result += 1;
  }
  return result;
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
