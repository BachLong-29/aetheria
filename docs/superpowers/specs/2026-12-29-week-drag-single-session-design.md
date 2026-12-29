# Week view: drag a task only when it has one session

## Intent

Dragging a task to another day in Week view moves the task's dates but leaves its session behind,
then asks what to do. With `Later`, the card stays where it was. A drag should move what the card
shows: the session.

## Rules

- A task card is draggable only when the task has **exactly one session, counted over all dates**
  (not only the week on screen).
- A task with no session or with two or more is not draggable. Its dates are edited in the modal.
- Dropping on another day does two writes, with no prompt:
  - the session's `date` becomes the target day (time and duration unchanged);
  - the task's `startDate` becomes the target day.
- `endDate` is the deadline:

| Task                                 | Target                 | `endDate`   |
| ------------------------------------ | ---------------------- | ----------- |
| no `endDate`                         | any                    | stays empty |
| `endDate` = `startDate` (one day)    | any                    | target      |
| range, target on or before `endDate` | e.g. earlier or inside | unchanged   |
| range, target after `endDate`        | past the deadline      | target      |

- Dropping on the same day does nothing.
- If a write fails, refetch tasks and blocks so the card shows what the server has.

## Unchanged

- Quest drag, Day view slot drag, `Next day`, edit modal and overdue review (their session prompts
  stay), API shapes, mobile app.

## Approaches

1. **Drag only single-session tasks** (picked): one card, one session, one meaning.
2. Drag any session and leave the others: more cards movable, but `startDate` has no clear rule.
3. Keep moving the whole task and shift all sessions: moves days the user did not touch.

## Implementation notes

- Session count: `useScheduleBlocks({ sourceType: 'task' })` without a date range, grouped by
  `sourceId`. No API change. While it loads, task cards are not draggable.
- Date rule as a pure function in `src/features/tasks/utils/`, with tests.
- `WeekView.tsx`: replace the `Boolean(task.endDate)` drag lock; drop the session prompt from drag.
- Update `../aetheria-docs/requirements/week-view-rescheduling.md`, including its stale line that
  says habit drag code cannot run (no change to that code here).
