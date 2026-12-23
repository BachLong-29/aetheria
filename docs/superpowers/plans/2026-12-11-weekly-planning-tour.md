# Weekly Planning Tour Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** `/plan-week` stepper that walks events, habits, tasks, quests, budget, then a 7-day overview, with quick edits.

**Architecture:** Pure helpers in `src/features/plan-week/utils/week-plan.ts` (tested). Client page composes existing hooks; no server change. Week-done flag in localStorage.

**Spec:** `/Users/katchy/Documents/workspace/tools/aetheria-docs/requirements/weekly-planning-tour.md`

## Global Constraints

- No server/API change. Reuse hooks: `useEventOccurrences`, `useOverrideEvent`, `useHabits`, `useHabitLogsRange`, `useTasks`, `useUpdateTask`, `useQuests`, `useMoveQuest`, `useBudgets`, `useCalendar`.
- Weeks start Monday; dates are local `YYYY-MM-DD` strings (no UTC parse).
- i18n in en/vi/th under namespace `planWeek`.
- No commit unless asked.

## Review Focus

1. Sunday opens next week; Monday–Saturday this week; month/year boundaries.
2. Week spanning two months shows budgets of both months.
3. localStorage unavailable never breaks the page.
4. Habit with entries on several weekdays shows each time on its own day.
5. Notification click on a planning notification opens `/plan-week`.

### Task 1: Pure helpers (TDD)

`week-plan.ts`: `weekStartOf(date)`, `defaultPlanWeek(today)`, `weekMonths(weekStart)`, `habitGrid(habits, weekStart)`, `budgetPace(budget, today)`, `sortBudgets(budgets)`, `weekDoneKey(weekStart)`.

### Task 2: State hook `useWeekPlanned(weekStart)` (try/catch storage).

### Task 3: Step components + page + route `(protected)/plan-week` (layout like finance).

### Task 4: Entry points: Sunday notification click, topbar sheet link, i18n en/vi/th.

### Task 5: tsc, eslint, jest, sonnet review, ask to commit.
