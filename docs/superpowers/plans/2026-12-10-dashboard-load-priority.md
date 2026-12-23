# Dashboard Load Priority Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/dashboard` fetches only what the first screen needs at load; everything else waits for the day list, for the user to open it, or for its panel to be on screen.

**Architecture:** One definition of "the day list is ready" (`useDayReady`) that "gọi sau" hooks read as `enabled`. Hooks of closed modals take an `enabled` option fed by their `open` state. `MainDashboard` mounts the desktop tree or the mobile tree, not both. The day's habit logs and schedule blocks come out of the week query when the day lies inside the loaded week.

**Tech Stack:** Next.js 16, React Query, zustand, jest (`@/` alias).

**Spec:** `/Users/katchy/Documents/workspace/tools/aetheria-docs/requirements/dashboard-load-priority.md`

## Global Constraints

- Rendered result must not change: day list, bell badge, mobile week strip, overdue review, penalty (R9).
- **`GET /tasks` (full list) stays in "gọi ngay".** `useScheduleDayTasks` resolves block-scheduled tasks with `apiTasks.find(...)` and derives cancelled habits from it; deferring it would drop tasks from the day list. (Ruling from reading the code, replaces part of R3.)
- No server or endpoint change.
- A hook's new `enabled` option defaults to `true`, so every caller that does not pass it behaves as before.
- Commit messages: English, conventional, body lines ≤ 100 chars (commitlint).

## Review Focus

1. Selected day is outside the current week: the day's habit logs and schedule blocks must still be fetched and shown (test: `isInWeek` false → day query enabled).
2. Selected day is the first (Monday) or last (Sunday) day of the week, and the Monday after: boundaries of `isInWeek`.
3. Modal opened by keyboard shortcut right after load (QuickAddTransaction, QuickNotes) must still show data once loaded, not stay empty.
4. User on Habits or Stats tab at load: the "gọi sau" group must still start (the gate is the day query, not the Schedule panel being visible).
5. Desktop first paint swaps from the mobile tree to the desktop tree once; nothing may crash or double-submit during the swap.

---

### Task 1: Week-window helper

**Files:**

- Create: `src/features/dashboard/utils/week-window.ts`
- Test: `src/features/dashboard/utils/week-window.test.ts`

**Interfaces:**

- Produces: `isInWeek(date: string, weekStart: string): boolean` and `pickDay<T>(items: readonly T[], date: string, dateOf: (item: T) => string): T[]`.

- [ ] **Step 1: Write the failing tests** — `isInWeek('2026-12-07', '2026-12-07')` true (Monday), `'2026-12-13'` true (Sunday), `'2026-12-14'` false (next Monday), `'2026-12-06'` false (day before), malformed `'x'` false, across a month end (`weekStart '2026-11-30'`, date `'2026-12-06'` true). `pickDay` keeps only items whose `dateOf` equals `date`, keeps order, empty list → `[]`.
- [ ] **Step 2: Run** `npx jest src/features/dashboard/utils/week-window.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement** both functions; compare `YYYY-MM-DD` strings via `shiftDay` from `components/schedule/week-strip.ts` (local time, no UTC drift).
- [ ] **Step 4: Run again.** Expected: PASS.

### Task 2: Day logs and blocks reuse the week query

**Files:**

- Modify: `src/features/dashboard/hooks/useHabitLogs.ts`, `src/features/schedule/hooks/useScheduleBlocks.ts` (accept `options?: { enabled?: boolean }`, default true)
- Modify: `src/features/dashboard/hooks/useScheduleDayTasks.ts` (`apiHabitLogsForDay`, `dayTaskBlocks`)

**Interfaces:**

- Consumes: `isInWeek`, `pickDay` (Task 1).
- Produces: unchanged `useScheduleDayTasks` result.

- [ ] **Step 1: Test** (in `week-window.test.ts`) a case that mirrors the hook rule: with `isInWeek` true the day list equals `pickDay(weekItems, date, …)`; with false the caller must fetch (documented by the `enabled: !inWeek` expression in the hook, covered by Review Focus 1).
- [ ] **Step 2: Add the `enabled` option** to `useHabitLogs` and `useScheduleBlocks`.
- [ ] **Step 3: In `useScheduleDayTasks`** compute `inWeek = isInWeek(selectedDateStr, logRangeFrom)`. Call the day queries with `enabled: !inWeek`. Set `apiHabitLogsForDay = inWeek ? pickDay(weekHabitLogs, …) : dayQueryData` and `dayTaskBlocks` likewise. Habit logs carry an ISO `date`, so match with `toLocalDate(new Date(l.date))`, as the existing merge does.
- [ ] **Step 4:** `npx tsc --noEmit` and `npx jest`. Expected: clean, all pass.

### Task 3: `useDayReady`

**Files:**

- Create: `src/features/dashboard/hooks/useDayReady.ts`

**Interfaces:**

- Produces: `useDayReady(): boolean`, true once `useTasks(today, today)` has succeeded. It reuses the key the day panel uses for today, so it adds no request when the selected day is today.

- [ ] **Step 1:** Implement with `useTasks(todayStr, todayStr)` and `isSuccess`. Also return true when that query is in `isError`, so a failed request never blocks the group forever.
- [ ] **Step 2:** `npx tsc --noEmit`. Expected: clean.

### Task 4: "Gọi sau" group waits for `useDayReady`

**Files:**

- Modify: `src/features/projects/hooks/useProjects.ts` (`options?: { enabled?: boolean }`), `src/features/dashboard/hooks/useNotifications.ts` (`useNotifications(options?)`)
- Modify: `useScheduleDayTasks.ts` (pass `enabled: dayReady` to `useProjects`), `CashLogReminderModal.tsx`, `usePenaltyFlow.ts`, `useOverdueReview.ts` (start its effect only when `dayReady`)

- [ ] **Step 1:** Add the `enabled` options (default true).
- [ ] **Step 2:** Wire `useDayReady()` into the five call sites. `useOverdueReview` keeps calling `useTasks()` immediately; only its effect (auto-archive, notify) adds `dayReady &&`.
- [ ] **Step 3:** `npx tsc --noEmit`, `npx eslint` on touched files, `npx jest`.

### Task 5: "Chưa cần" group waits for open

**Files:**

- Modify: `useNotes.ts`, `useWallets.ts`, `useFinanceCategories.ts`, `useTaskSearch.ts` (each gets `options?: { enabled?: boolean }`)
- Modify: `QuickNotes.tsx` (`enabled: open`), `QuickAddTransaction.tsx` (`enabled: open`), `TaskPickerModal` caller in `WeekView.tsx` (`enabled` = picker open)

- [ ] **Step 1:** Check each component for other readers of the same data while closed (for example a badge count). Where one exists, keep the query on for that reader and say so in the ledger.
- [ ] **Step 2:** Add the option and pass `open`.
- [ ] **Step 3:** `npx tsc --noEmit`, `npx eslint`, `npx jest`.

### Task 6: One tree per breakpoint

**Files:**

- Modify: `src/features/dashboard/components/layout/MainDashboard.tsx`

- [ ] **Step 1:** `const isDesktop = useMediaQuery('(min-width: 1025px)')`. Render the desktop grid only when `isDesktop`, the mobile block only when not. Keep the existing class names so SSR and styles are unchanged.
- [ ] **Step 2:** `npx tsc --noEmit`, `npx eslint`, `npx jest`.
- [ ] **Step 3:** Look at it in a browser at 390px and at desktop width. Say plainly if it was not looked at.

### Task 7: Full check and review

- [ ] **Step 1:** `npx tsc --noEmit`, `npx eslint src`, `npx jest`. Read the numbers.
- [ ] **Step 2:** Dispatch a `sonnet` reviewer on the whole diff with the Review Focus list. Fix Critical and Important findings test-first; list Minor ones.
- [ ] **Step 3:** Ask the user once whether to commit.
