// Business rules, ported from the existing dashboard (dashboard-app.jsx, tasks-app.jsx). Pure functions.
import { toHours, landOf, LANDS, dayKey, nowHours, daysBetween } from './clock.js';

export const EXP_BY_RANK = { S: 150, A: 120, B: 90, C: 60, D: 50 };
export const COINS_BY_RANK = { S: 40, A: 30, B: 25, C: 15, D: 12 };
export const GEMS_FOR_S = 5;
export const LEVEL_CURVE = 1.3;

export const rewardOf = (q) => ({ exp: EXP_BY_RANK[q.rank] ?? EXP_BY_RANK.C, coins: COINS_BY_RANK[q.rank] ?? COINS_BY_RANK.C, gems: q.rank === 'S' ? GEMS_FOR_S : 0 });
/** Longer quests are worth more. Used when a quest is added without a rank. */
export const rankFor = (mins) => (mins >= 120 ? 'A' : mins >= 60 ? 'B' : mins >= 30 ? 'C' : 'D');

export function gain(profile, r, sign = 1) {
  let { level, exp, expNext } = profile; exp += r.exp * sign; let levelled = 0;
  while (exp >= expNext) { exp -= expNext; expNext = Math.round(expNext * LEVEL_CURVE); level++; levelled++; }
  while (exp < 0 && level > 1) { level--; expNext = Math.round(expNext / LEVEL_CURVE); exp += expNext; }
  return { profile: { ...profile, level, exp: Math.max(0, exp), expNext, coins: Math.max(0, profile.coins + r.coins * sign), gems: Math.max(0, profile.gems + r.gems * sign) }, levelled };
}

export const quests = (day = []) => day.filter((q) => q.kind !== 'event');
export const events = (day = []) => day.filter((q) => q.kind === 'event');
export const byTime = (a, b) => toHours(a.time) - toHours(b.time) || (a.kind === 'event' ? -1 : 1) - (b.kind === 'event' ? -1 : 1);
export const landForTime = (time) => landOf(toHours(time)).id;

export function daySummary(day = []) {
  const q = quests(day), done = q.filter((x) => x.done), total = q.reduce((s, x) => s + x.mins, 0), left = q.filter((x) => !x.done).reduce((s, x) => s + x.mins, 0);
  return { total: q.length, done: done.length, pct: q.length ? done.length / q.length : 0, minsTotal: total, minsLeft: left, perfect: q.length > 0 && done.length === q.length };
}
export const groupByLand = (day = []) => LANDS.map((l) => ({ ...l, items: day.filter((q) => landForTime(q.time) === l.id).sort(byTime) }));

/** Overdue only once its own time slot has passed. */
export function isOverdue(q, now = new Date()) {
  if (q.kind === 'event' || q.done) return false; const d = daysBetween(q.date, dayKey(now)); if (d > 0) return true; if (d < 0) return false;
  return toHours(q.time) + q.mins / 60 < nowHours(now);
}
/** What to do next: the first open quest from now on, otherwise the first one still waiting. */
export function nextQuest(day = [], now = new Date()) {
  const open = quests(day).filter((q) => !q.done).sort(byTime); if (!open.length) return null; if (daysBetween(open[0].date, dayKey(now)) !== 0) return open[0];
  const h = nowHours(now); return open.find((q) => toHours(q.time) + q.mins / 60 >= h) || open[0];
}
export const pctOf = (p) => (p.total ? Math.round((p.done / p.total) * 100) : 0);
