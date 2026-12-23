# Day-complete celebration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Congratulate once per day, on web and app, when the last thing owed today is ticked.

**Architecture:** The completion endpoints add `dayCompleted` to their response; each client's axios interceptor picks it up and a globally mounted modal shows it.

**Tech Stack:** Next.js 16 API + React (`aetheria`), Expo (`aetheria-app`), Mongoose, Jest.

**Spec:** `../specs/2026-12-23-day-complete-design.md`

## Global Constraints

- "Day complete" = streak rule: events and tasks without a start time do not count; at least one item, none left.
- Today in the user's timezone; once per day per account.
- Additive API only. A failure in the check never fails the tick.
- No change to streak, XP, coins, `aetheria-tui`.
- Branch `feature/day-complete` in `aetheria`, `aetheria-app`, `aetheria-docs`. Do not commit.
- Follow each repo's CLAUDE.md (Next docs in `node_modules/next/dist/docs/`; app animation and `ButtonRow` rules).
- Text: web `en`, `vi`, `th`; app `en`, `vi` (it has no `th`).

## Review Focus

- Ticking a past day's habit while today is already complete: nothing.
- Ticking an item that is not on today (backlog, another day): nothing.
- Two quick ticks or web and app at once: one popup only.
- Level-up on the same tick (app): day-complete waits until the level-up dialog closes.
- Untick then re-tick: nothing.

---

### Task 1: Server flag

**Files:** Create `src/server/services/day-complete.ts`, `day-complete.test.ts`. Modify `src/server/models/user-profile.model.ts`, `src/types/progress.ts`, and the routes under `src/app/api/v1/`: `habits/logs`, `task-logs`, `tasks/[id]`, `quests/[id]`, `schedule-blocks/[id]`.

**Interfaces (Produces):**

- `interface DayCompleted { date: string; total: number }` in `types/progress.ts`; responses carry `data.dayCompleted?: DayCompleted`.
- `completedTotal(items: CalendarItem[], sourceId: string): number | null` — pure: null unless `sourceId` is among the counted items and all counted items are `done`.
- `checkDayComplete(userId: string, sourceId: string, itemDate?: string): Promise<DayCompleted | null>` — today via `dayKeyIn(setting.timezone)`; null if `itemDate` is given and differs; `buildCalendar(userId, today, today)`; claim with `UserProfileModel.updateOne({ userId, dayCelebrated: { $ne: today } }, { $set: { dayCelebrated: today } })`, return only when `modifiedCount === 1`; catches and logs all errors, returns null.
- Profile field `dayCelebrated?: string`.

**Route rule:** call only after a completing write (done true / status `done` / log created). `sourceId` is the habit, task or quest id (for a block, its `sourceId`). Habit and task-log pass their `date`.

- [ ] Write failing tests:

```ts
expect(completedTotal([done('a'), done('b'), event()], 'a')).toBe(2);
expect(completedTotal([done('a'), planned('b')], 'a')).toBeNull();
expect(completedTotal([done('a'), untimedTask('x')], 'a')).toBe(1);
expect(completedTotal([done('a')], 'zzz')).toBeNull();
expect(completedTotal([], 'a')).toBeNull();
// checkDayComplete, models and buildCalendar mocked:
// past itemDate -> null; modifiedCount 0 -> null; buildCalendar throws -> null; else { date: today, total: 2 }
```

- [ ] `npx jest day-complete` → FAIL
- [ ] Implement service, field, route calls
- [ ] `npx jest && npm run type-check && npm run lint` → PASS

### Task 2: Web popup

**Files:** Create `src/stores/day-complete.store.ts`, `src/features/day-complete/components/DayCompleteModal.tsx`, its test. Modify `src/libs/axios/instance.ts`, `src/app/[locale]/(protected)/layout.tsx`, `src/i18n/locales/{en,vi,th}/common.json`.

**Interfaces:**

- Consumes: `DayCompleted`.
- Produces: `useDayCompleteStore { day: DayCompleted | null; announce(day); dismiss() }`.

**UI:** reuse the look and classes of `plan-week/components/PlanDoneModal.tsx`: ✓ badge, sparks, title, date in the locale, "N of N done", one close button. Namespace `dayComplete`: `title` "Day complete!" / "Hoàn tất ngày!" / "ครบทั้งวันแล้ว!", `count` "{total} of {total} done", `body`, `close`.

- [ ] Write failing tests: interceptor response with `data.dayCompleted` sets the store; modal hidden when `day` null, shows title and count, close dismisses.
- [ ] `npx jest day-complete DayComplete` → FAIL
- [ ] Implement
- [ ] `npx jest && npm run type-check && npm run lint` → PASS
- [ ] Run `npm run dev`, tick the last item at phone and desktop width

### Task 3: App popup and spec note

**Files (`aetheria-app`):** Create `src/stores/day-complete.store.ts`, `src/features/day-complete/day-complete-modal.tsx`, store test. Modify `src/libs/api-client.ts`, `src/types/progress.ts`, `src/app/(protected)/_layout.tsx`, `src/i18n/locales/{en,vi}`.
**Docs:** add a short "Day complete" section to `aetheria-docs/requirements/character.md` (keep the file at or under 150 lines; if over, new `day-complete.md` linked from the index).

**Interfaces:** same store shape and `DayCompleted` as Task 2.

**UI:** same content, styled like `features/plan-week/components/plan-done-modal.tsx`. `open = day !== null && levelUp === null` (`useRewardStore`).

- [ ] Write failing tests: api client stores `dayCompleted`; `open` is false while `levelUp` is set
- [ ] `npx jest day-complete` → FAIL
- [ ] Implement, add spec note
- [ ] `npx jest && npx tsc --noEmit` → PASS
