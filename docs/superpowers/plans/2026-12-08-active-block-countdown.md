# Active Block Countdown Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The "active" block above the Schedule day list counts down the time left (100% to 0%) for tasks, quests and habits, never shows events, and gets a tidier layout with a quick tick button.

**Architecture:** Move the "which item is active, and what is its window" logic out of `ActiveBlock.tsx` into a pure module `active-block.ts` with tests. The component keeps its 30-second clock (solution A) and only renders. `TaskDayView` passes its existing `onToggleDone` down for the quick tick.

**Tech Stack:** React 19, Next.js 16, next-intl, jest (`@/` alias), Tailwind with CSS tokens.

**Spec:** `/Users/katchy/Documents/workspace/tools/aetheria-docs/requirements/active-block.md`

## Global Constraints

- Replies to the user in Vietnamese; docs, plans and commits in full sentences. No commit, push or merge until the user says so. Subagents use model `sonnet`, never `fable`.
- Window of an item: `[startTime, startTime + est)`, `est <= 0` falls back to 60 minutes. Item with no `startTime` uses the whole current slot: morning 6-10, deep 10-13, afternoon 13-17, evening 17-22; outside 6-22 there is no slot.
- Only items of today (`day === 0`) that are not `done`. Source `event` is never active. Rank task (0), quest (1), habit (2); same rank by priority critical, high, medium, low. A timed item in its window beats any slot-only item.
- The ring shows remaining time as a percentage: 100% at the window start, 0% at its end, clamped. At 15 minutes or less the text and the ring turn rose.
- Dropped from the block: current clock, "started" / "slot ends" lines, XP line, streak and combo. Kept: slot label with an active marker, title, time left, ring, quick tick button.
- Tick interval stays 30 seconds. Do not change `UITask.progress` or any server code.

## Review Focus

1. The window ends while the block is shown: the next running item appears, or the block disappears (boundary: `now == end` is outside, `now == start` is inside).
2. 22:00 to 06:00 has no slot, so a slot-only item shows nothing then.
3. A task and a habit run at the same time: the task wins; two tasks: the higher priority wins.
4. An event with a `startTime` inside its window is never returned, even when it is the only candidate.
5. Narrow phones (320px) with a long title: title truncates, tick button and ring stay fully visible; tapping the tick button does not open or expand anything else.

---

### Task 1: Pure active-item logic

**Files:**

- Create: `src/features/tasks/components/day/active-block.ts`
- Test: `src/features/tasks/components/day/active-block.test.ts`

**Interfaces:**

- Consumes: `UITask`, `TaskSlot` from `../../data/mock`.
- Produces:
  - `interface ActiveWindow { startMs: number; endMs: number }`
  - `interface ActiveItem { task: UITask; window: ActiveWindow; slotOnly: boolean }`
  - `resolveActive(tasks: UITask[], now: Date): ActiveItem | null`
  - `remainingFraction(window: ActiveWindow, nowMs: number): number` (0 to 1)
  - `remainingMinutes(window: ActiveWindow, nowMs: number): number` (ceil, at least 0)
  - `LOW_TIME_MINUTES = 15`

- [ ] **Step 1: Write the failing tests** in `active-block.test.ts`, building tasks with a small `mk(partial)` helper (`day: 0`, `done: false`, `source: 'task'`, `priority: 'medium'`, `est: 60`, `slot: 'deep'`). Test names and assertions:
  - `returns null for no tasks, done tasks, other days and events` (event with `startTime` inside its window is the only candidate and still returns null).
  - `timed item is active from start (inclusive) to end (exclusive)`: 11:00 + 60 min, `now` 10:59:59 null, 11:00:00 item, 11:59:59 item, 12:00:00 null.
  - `est of 0 or less falls back to 60 minutes`.
  - `task beats quest beats habit when all are running` and `same kind is ordered by priority`.
  - `timed item beats a slot-only item`.
  - `slot-only item gets the whole slot as its window` (deep slot at 11:23: `startMs` 10:00, `endMs` 13:00, `slotOnly` true) and `slot-only item is ignored outside 06:00-22:00` (05:59 and 22:00 null).
  - `done item is skipped and the next running one is chosen`.
  - `remainingFraction is 1 at start, 0.5 at the middle, 0 at the end and clamps outside`.
  - `remainingMinutes rounds up and never goes below 0` (37 min 10 s left gives 38).

- [ ] **Step 2: Run** `npx jest src/features/tasks/components/day/active-block`. Expected: FAIL with "Cannot find module './active-block'".

- [ ] **Step 3: Implement** `active-block.ts` with the signatures above. One timed pass picks the best candidate by rank then priority; if none, one slot-only pass for the current slot. Slot bounds as a constant table.

- [ ] **Step 4: Run** the same command. Expected: all tests PASS, then `npx jest` for the whole suite stays green.

- [ ] **Step 5: Do not commit** (user commits later).

### Task 2: Component, wiring, strings

**Files:**

- Modify: `src/features/tasks/components/day/ActiveBlock.tsx` (render only; use `active-block.ts`)
- Modify: `src/features/tasks/components/day/TaskDayView.tsx` (pass `onToggleDone` to `ActiveBlock`)
- Modify: `src/i18n/locales/{en,vi,th}/common.json` (`tasks.activeBlock` is currently an empty object)
- Modify: `/Users/katchy/Documents/workspace/tools/aetheria-docs/requirements/event-live.md` (one line pointing to `active-block.md`)

**Interfaces:**

- Consumes: Task 1 exports; `onToggleDone: (id: string) => void` from `TaskDayViewProps`.
- Produces: `ActiveBlock` props `{ tasks: UITask[]; onToggleDone: (id: string) => void }`.

- [ ] **Step 1: Add strings** under `tasks.activeBlock` in all three locales: `active` ("Active"), `timeLeftMin` ("{minutes}m left"), `timeLeftHourMin` ("{hours}h {minutes}m left"), `timeLeftHour` ("{hours}h left"), `endingSoon` ("Ending soon"), `markDone` ("Mark as done"). Insert by text, not by re-dumping the JSON (that reformats unrelated lines).

- [ ] **Step 2: Rewrite the component.** Layout: pulse dot, one text column (eyebrow `▶ {slot glyph} {slot label} · {active}`, title, time left), round tick button with `aria-label`, ring on the right. Ring offset is `circumference * (1 - remainingFraction)`; the percent label is `Math.round(fraction * 100)`. Rose for text and ring when `remainingMinutes <= LOW_TIME_MINUTES`. Keep the 30 s `setInterval` and the end-of-window `setTimeout`. The tick button calls `onToggleDone(task.id)` with `stopPropagation`.

- [ ] **Step 3: Wire** `<ActiveBlock tasks={selectedTasks} onToggleDone={onToggleDone} />` in `TaskDayView.tsx`.

- [ ] **Step 4: Verify** `npx tsc --noEmit -p .`, `npx eslint src/features/tasks src/i18n`, `npx prettier --check` on changed files. Expected: no output / "All matched files use Prettier code style".

- [ ] **Step 5: Docs.** Add the pointer line to `event-live.md`; the spec file is already written. Leave both uncommitted.

### Task 3: Verify and independent review

- [ ] **Step 1:** `npx jest`, `npx tsc --noEmit -p .`, `npx eslint src`. Expected: green, with real counts in the report.
- [ ] **Step 2:** Run the app locally; open Schedule day view at 390px, 320px and desktop; with an item running read the screenshots (ring below 100% and moving between two shots 30 s apart, low-time rose state if reproducible, no event shown, tick button removes the item). If login is not possible, say plainly that the UI was not looked at.
- [ ] **Step 3:** Dispatch a review subagent on model `sonnet` over the diff with the Review Focus list. Fix Critical and Important findings test-first; list Minor ones.
- [ ] **Step 4:** Report each requirement R1-R6 as done, partial or blocked, then ask the user whether to commit.
