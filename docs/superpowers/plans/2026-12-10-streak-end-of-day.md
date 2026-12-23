# Streak End-of-Day Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Streak is settled only for finished days, by an hourly cron; request paths only read the stored number.

**Architecture:** `streak.ts` splits into pure helpers (`planSettle`, `foldStreak`) and `syncStreak(userId, today)` (past days only). A new `settleDueStreaks()` walks profiles, decides per user timezone who is due, and calls `syncStreak`. A cron route guarded by `CRON_SECRET` calls it hourly. Profile, stats and `awardProgress` stop calling `syncStreak`.

**Tech Stack:** Next.js 16 route handler, Mongoose, Vercel Cron, jest (node, pure logic only).

**Spec:** `/Users/katchy/Documents/workspace/tools/aetheria-docs/requirements/streak-end-of-day.md`

## Global Constraints

- No UI change (S9). `reward.streak` field stays, value = stored streak.
- Day keys are `YYYY-MM-DD` in the user's timezone (`dayKeyIn`).
- Commit message: English, conventional, body lines <= 100 chars. Do not commit unless the user says so.

## Review Focus

1. User with no `lastActiveDay` (never settled) is still settled from creation day.
2. Gap longer than 62 days resets to 0 and scans only the last 62.
3. Two overlapping runs do not count one day twice (filter on `lastActiveDay` kept).
4. A bad timezone string falls back to UTC, does not crash the whole run.
5. One user's failure does not stop the rest of the run.

### Task 1: Pure helpers

**Files:** Modify `src/server/services/streak.ts`; Test `src/server/services/streak.test.ts`; Modify `src/server/services/progress.ts` (`dayKeyIn(timeZone, at = new Date())`).

**Interfaces (produces):**

- `planSettle(input: { today: string; lastActiveDay?: string; createdDay: string; streak: number }): { from: string; to: string; streak: number } | null` (`to` = yesterday; null when nothing to settle).
- `foldStreak(streak: number, from: string, to: string, states: Map<string, DayState>): number`.

- [ ] Tests first: null when `lastActiveDay >= yesterday`; from = day after `lastActiveDay`; no `lastActiveDay` starts at `createdDay` (and createdDay = today gives null); gap > 62 days gives `streak: 0` and `from` = yesterday - 61; fold: done +1, incomplete 0, absent unchanged, order oldest first (`done, incomplete` ends 0, `incomplete, done` ends 1).
- [ ] Run, see them fail (module exports missing). Implement. Run, pass.

### Task 2: `syncStreak` past days only + `settleDueStreaks`

**Files:** Modify `streak.ts`.

**Interfaces:**

- `syncStreak(userId: string, today: string): Promise<number>` (no `includeToday`).
- `settleDueStreaks(): Promise<{ checked: number; settled: number; failed: number }>`.

- [ ] `syncStreak` reads profile (`streak lastActiveDay createdAt`), uses `planSettle` + `dayStates` + `foldStreak`, writes with the same `lastActiveDay` filter, sets `lastActiveDay = to`.
- [ ] `settleDueStreaks`: load profiles (`userId streak lastActiveDay createdAt`, lean), settings timezone map, compute per user `today = dayKeyIn(tz)` and `createdDay = dayKeyIn(tz, createdAt)`, skip when `planSettle` is null, run the rest with concurrency 5, catch per user.
- [ ] `npx tsc --noEmit`.

### Task 3: Cron route + vercel.json

**Files:** Create `src/app/api/v1/cron/streak/route.ts`, `vercel.json`.

- [ ] `GET`: header `Authorization: Bearer ${CRON_SECRET}` compared with `compareSecret`; missing env or mismatch gives 401; otherwise `connectDB`, `settleDueStreaks`, return counts. `export const maxDuration = 60`.
- [ ] `vercel.json`: `{"crons":[{"path":"/api/v1/cron/streak","schedule":"0 * * * *"}]}`.

### Task 4: Request paths read only

**Files:** Modify `profile/route.ts`, `stats/route.ts`, `progress.ts`.

- [ ] Profile: drop `syncStreak` and its import; use `serializeProfile(profile)` as is.
- [ ] Stats: `streak: profile?.streak ?? 0`; drop unused imports and vars.
- [ ] `awardProgress`: remove both `syncStreak` calls, `STREAK_KINDS`; `streak = profile?.streak ?? 0`.
- [ ] `npx tsc --noEmit`, `npx eslint` on touched files, `npx jest`.

### Task 5: Docs and review

- [ ] Update `aetheria-docs/requirements/character.md` Streak section and edge cases to the new rule.
- [ ] Dispatch a `sonnet` reviewer on the diff with the Review Focus; fix Critical/Important test-first; ask once about committing.
