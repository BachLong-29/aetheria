# Day-complete celebration (web + app) — design

## Intent

When the last task, habit or quest of today is ticked, congratulate the user for finishing the day.

## Goals

- Popup on web (`aetheria`) and app (`aetheria-app`) right after the last tick.
- Shown once per day per account, across devices.

## Non-goals

- No change to streak, XP or coins. Nothing in `aetheria-tui`.

## Rules

- "Day complete" = the streak rule (`dayTally` in `server/services/streak.ts`): at least one item,
  none left. Habits, quests and task sessions count; events and tasks without a block do not.
- Today only, in the user's timezone. Ticking a past day shows nothing.
- Untick and re-tick, or adding and finishing more items the same day, shows nothing again.

## Approaches

1. **Server flag (chosen):** the completion response carries `dayCompleted`. One rule for both
   clients; costs a calendar build per tick.
2. Each client computes it: no API change, but the rule is written twice and drifts.
3. Client calls `/calendar` after each tick: no API change, extra request on both.

## Design

- Server: after a completion, if today is complete and not yet celebrated, store the day on
  `UserProfile` with a conditional update and return `dayCompleted: { date, total }`.
  Additive field; old app builds ignore it. A failure here never fails the tick.
- Web and app: the place that already handles `reward` opens a modal styled like `PlanDoneModal`:
  check mark, title, date, item count, close button. It waits for a level-up modal to close.
- Text in `en`, `vi`, `th`. Spec note added in `aetheria-docs/requirements/`.

## Left to the builder

Which completion endpoints need the flag (all that can finish an item), component placement.
