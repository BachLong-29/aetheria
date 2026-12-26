import mongoose from 'mongoose';

import { NotificationModel } from '@/server/models/notification.model';
import { UserProfileModel } from '@/server/models/user-profile.model';
import { UserSettingModel } from '@/server/models/user-setting.model';
import { isOwed } from '@/server/services/day-complete';
import { enforceNotificationCap } from '@/server/services/notification-cleanup';
import { dayKeyIn, hourIn } from '@/server/services/progress';
import { buildCalendar } from '@/server/services/schedule-engine';
import {
  buildShieldUsedNotification,
  buildStreakRiskNotification,
} from '@/server/services/streak-notification';
import {
  canSettle,
  pendingDay,
  planWarn,
  runBatches,
  settleDay,
  stateOf,
} from '@/server/services/streak-plan';
import type { DayState } from '@/server/services/streak-plan';

/** Users settled at the same time; each one runs a calendar build, so keep the load bounded. */
const SETTLE_CONCURRENCY = 5;

/**
 * What one day asked of the user: every habit, scheduled task session and quest on it, and how
 * many of those are still not done. Events are reminders, and a task with only an estimate has
 * no session, so neither is owed.
 */
async function dayTally(userId: string, day: string): Promise<{ total: number; left: number }> {
  const items = await buildCalendar(userId, day, day);
  let total = 0;
  let left = 0;
  for (const item of items.filter(isOwed)) {
    total += 1;
    if (item.status !== 'done') left += 1;
  }
  return { total, left };
}

async function dayState(userId: string, day: string): Promise<DayState> {
  const { total, left } = await dayTally(userId, day);
  return stateOf(total, left);
}

/** Puts a notification in the user's bell once: a second call with the same `dedupeKey` adds nothing. */
async function notifyOnce(
  userId: string,
  fields: { dedupeKey: string } & Record<string, unknown>,
): Promise<void> {
  const uid = new mongoose.Types.ObjectId(userId);
  await NotificationModel.updateOne(
    { userId: uid, dedupeKey: fields.dedupeKey },
    { $setOnInsert: { userId: uid, ...fields } },
    { upsert: true },
  );
  await enforceNotificationCap(uid);
}

/**
 * Settles yesterday for one user: at once when everything was done (+1), and from the grace hour
 * on whatever its state: a Streak Shield is spent if there is one, else the streak goes to 0.
 * Before the grace hour a day with work left is left alone. Older days are
 * never counted back. The write only applies while `lastActiveDay` (and, when a shield is
 * spent, the shield) is still what was read, so two runs cannot settle a day twice.
 * Returns the streak after settling.
 */
export async function syncStreak(
  userId: string,
  today: string,
  hour: number,
  createdDay: string,
): Promise<number> {
  const profile = await UserProfileModel.findOne({ userId }).select(
    'streak streakShields lastActiveDay',
  );
  if (!profile) return 0;

  const plan = pendingDay({ today, lastActiveDay: profile.lastActiveDay, createdDay });
  if (!plan) return profile.streak;

  const state = await dayState(userId, plan.day);
  if (!canSettle({ hour, state })) return profile.streak;
  const next = settleDay({
    streak: profile.streak,
    shields: profile.streakShields ?? 0,
    gap: plan.gap,
    state,
  });

  const written = await UserProfileModel.updateOne(
    {
      userId,
      lastActiveDay: profile.lastActiveDay ?? null,
      ...(next.shieldUsed ? { streakShields: { $gte: 1 } } : {}),
    },
    {
      $set: { streak: next.streak, lastActiveDay: plan.day },
      ...(next.shieldUsed ? { $inc: { streakShields: -1 } } : {}),
    },
  );
  if (written.matchedCount > 0) {
    // The shield went without the user doing anything, so say so: once, in the bell. The write
    // above ran once for this day, and the key keeps a repeat from adding a second.
    if (next.shieldUsed) {
      try {
        await notifyOnce(
          userId,
          buildShieldUsedNotification({
            day: plan.day,
            streak: next.streak,
            shields: next.shields,
          }),
        );
      } catch (err) {
        // The day is settled and cannot be settled again, so a failure here is only logged.
        console.error('[streak] cannot notify shield use', userId, err);
      }
    }
    return next.streak;
  }
  // Another run settled this day first; use what it wrote.
  const latest = await UserProfileModel.findOne({ userId }).select('streak');
  return latest?.streak ?? next.streak;
}

/**
 * During the grace window, tells the user once that yesterday still has work left. The day is
 * marked checked either way, so the calendar is built once per user per day for this.
 */
export async function warnStreakRisk(userId: string, day: string): Promise<void> {
  const profile = await UserProfileModel.findOne({ userId }).select(
    'streak streakShields streakWarnDay',
  );
  if (!profile || profile.streakWarnDay === day) return;

  const { left } = await dayTally(userId, day);
  // Claim the day before sending, so two overlapping runs cannot both send it.
  const claimed = await UserProfileModel.updateOne(
    { userId, streakWarnDay: { $ne: day } },
    { $set: { streakWarnDay: day } },
  );
  if (claimed.modifiedCount === 0 || left === 0) return;

  try {
    const fields = buildStreakRiskNotification({
      day,
      left,
      streak: profile.streak,
      shields: profile.streakShields ?? 0,
    });
    await notifyOnce(userId, fields);
  } catch (err) {
    // Give the day back so the next hourly run tries again.
    await UserProfileModel.updateOne({ userId }, { $unset: { streakWarnDay: '' } });
    throw err;
  }
}

export interface SettleReport {
  checked: number;
  due: number;
  settled: number;
  /** Reminders checked for users still inside their grace window. */
  warned: number;
  failed: number;
  /** Due users left for the next run because this one ran out of time. */
  skipped: number;
}

/** Leaves headroom under the route's `maxDuration` so the run ends cleanly, not killed. */
const TIME_BUDGET_MS = 50_000;

/**
 * Hourly job: settles yesterday for every user whose day is done or whose local time has passed
 * the grace hour, and reminds users still inside the window. A user is due while yesterday is
 * not yet settled, so a cut-short run is picked up by the next.
 */
export async function settleDueStreaks(): Promise<SettleReport> {
  const deadline = Date.now() + TIME_BUDGET_MS;
  const [profiles, settings] = await Promise.all([
    UserProfileModel.find()
      .select('userId lastActiveDay streak streakShields streakWarnDay createdAt')
      .lean(),
    UserSettingModel.find().select('userId timezone').lean(),
  ]);
  const zoneOf = new Map(settings.map((s) => [s.userId.toString(), s.timezone || 'UTC']));

  type Job = { userId: string; today: string; hour: number; createdDay: string; warnDay?: string };
  const due: Job[] = [];
  const warn: Job[] = [];
  let failed = 0;
  for (const p of profiles) {
    const userId = p.userId.toString();
    try {
      const zone = zoneOf.get(userId) ?? 'UTC';
      const today = dayKeyIn(zone);
      const hour = hourIn(zone);
      // Only a never-settled profile starts from its creation day.
      const createdDay = p.lastActiveDay ? today : dayKeyIn(zone, p.createdAt);
      const job = { userId, today, hour, createdDay };
      const input = { ...job, lastActiveDay: p.lastActiveDay };
      // Every user with a pending day is looked at: a day already done settles at once, the
      // rest wait for the grace hour (see `syncStreak`). Those still inside the window are
      // also reminded, after the settle pass so a day that just settled is not warned about.
      if (pendingDay(input)) due.push(job);
      const day = planWarn({
        ...input,
        streak: p.streak,
        shields: p.streakShields ?? 0,
        warnDay: p.streakWarnDay,
      });
      if (day) warn.push({ ...job, warnDay: day });
    } catch (err) {
      failed += 1;
      console.error('[streak] cannot plan user', userId, err);
    }
  }

  const batch = await runBatches(
    due,
    SETTLE_CONCURRENCY,
    deadline,
    (d) => syncStreak(d.userId, d.today, d.hour, d.createdDay),
    Date.now,
    (d, reason) => console.error('[streak] cannot settle user', d.userId, reason),
  );
  const warned = await runBatches(
    warn,
    SETTLE_CONCURRENCY,
    deadline,
    (w) => warnStreakRisk(w.userId, w.warnDay as string),
    Date.now,
    (w, reason) => console.error('[streak] cannot warn user', w.userId, reason),
  );
  return {
    checked: profiles.length,
    due: due.length,
    settled: batch.ok,
    warned: warned.ok,
    failed: failed + batch.failed + warned.failed,
    skipped: batch.skipped + warned.skipped,
  };
}
