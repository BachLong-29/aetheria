import { UserProfileModel } from '@/server/models/user-profile.model';
import { UserSettingModel } from '@/server/models/user-setting.model';
import { dayKeyIn } from '@/server/services/progress';
import { buildCalendar } from '@/server/services/schedule-engine';
import { foldStreak, planSettle, runBatches } from '@/server/services/streak-plan';
import type { DayState } from '@/server/services/streak-plan';

/** Users settled at the same time; each one runs a calendar build, so keep the load bounded. */
const SETTLE_CONCURRENCY = 5;

/**
 * What each day in the range asked of the user: every habit, scheduled task session and quest
 * on it. Events are reminders, and a task with only an estimate has no session, so neither is
 * owed. Days that ask nothing are absent from the map.
 */
async function dayStates(userId: string, from: string, to: string): Promise<Map<string, DayState>> {
  const items = await buildCalendar(userId, from, to);
  const states = new Map<string, DayState>();
  for (const item of items) {
    if (item.sourceType === 'event') continue;
    if (item.sourceType === 'task' && item.startTime === null) continue;
    if (item.status !== 'done') states.set(item.date, 'incomplete');
    else if (!states.has(item.date)) states.set(item.date, 'done');
  }
  return states;
}

/**
 * Settles the days that have ended for one user: +1 for a day with everything done, back to 0
 * for one with work left, unchanged for one that asked nothing. Today is never settled, so a
 * task added late in the evening still counts against the day it belongs to. The write only
 * applies while `lastActiveDay` is still what was read, so two runs cannot count a day twice.
 * Returns the streak after settling.
 */
export async function syncStreak(
  userId: string,
  today: string,
  createdDay: string,
): Promise<number> {
  const profile = await UserProfileModel.findOne({ userId }).select('streak lastActiveDay');
  if (!profile) return 0;

  const plan = planSettle({
    today,
    lastActiveDay: profile.lastActiveDay,
    createdDay,
    streak: profile.streak,
  });
  if (!plan) return profile.streak;

  const states = await dayStates(userId, plan.from, plan.to);
  const streak = foldStreak(plan.streak, plan.from, plan.to, states);

  const written = await UserProfileModel.updateOne(
    { userId, lastActiveDay: profile.lastActiveDay ?? null },
    { $set: { streak, lastActiveDay: plan.to } },
  );
  if (written.matchedCount > 0) return streak;
  // Another run settled these days first; use what it wrote.
  const latest = await UserProfileModel.findOne({ userId }).select('streak');
  return latest?.streak ?? streak;
}

export interface SettleReport {
  checked: number;
  due: number;
  settled: number;
  failed: number;
  /** Due users left for the next run because this one ran out of time. */
  skipped: number;
}

/** Leaves headroom under the route's `maxDuration` so the run ends cleanly, not killed. */
const TIME_BUDGET_MS = 50_000;

/**
 * Hourly job: settles every user whose own day has just ended. A user is due while the day
 * before their today is not yet settled, so a missed or cut-short run is caught up by the next.
 */
export async function settleDueStreaks(): Promise<SettleReport> {
  const deadline = Date.now() + TIME_BUDGET_MS;
  const [profiles, settings] = await Promise.all([
    UserProfileModel.find().select('userId lastActiveDay streak createdAt').lean(),
    UserSettingModel.find().select('userId timezone').lean(),
  ]);
  const zoneOf = new Map(settings.map((s) => [s.userId.toString(), s.timezone || 'UTC']));

  const due: { userId: string; today: string; createdDay: string }[] = [];
  let failed = 0;
  for (const p of profiles) {
    const userId = p.userId.toString();
    try {
      const zone = zoneOf.get(userId) ?? 'UTC';
      const today = dayKeyIn(zone);
      // Only a never-settled profile starts from its creation day.
      const createdDay = p.lastActiveDay ? today : dayKeyIn(zone, p.createdAt);
      if (planSettle({ today, lastActiveDay: p.lastActiveDay, createdDay, streak: p.streak })) {
        due.push({ userId, today, createdDay });
      }
    } catch (err) {
      failed += 1;
      console.error('[streak] cannot plan user', userId, err);
    }
  }

  const batch = await runBatches(
    due,
    SETTLE_CONCURRENCY,
    deadline,
    (d) => syncStreak(d.userId, d.today, d.createdDay),
    Date.now,
    (d, reason) => console.error('[streak] cannot settle user', d.userId, reason),
  );
  return {
    checked: profiles.length,
    due: due.length,
    settled: batch.ok,
    failed: failed + batch.failed,
    skipped: batch.skipped,
  };
}
