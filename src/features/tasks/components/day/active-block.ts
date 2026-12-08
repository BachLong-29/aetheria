import type { TaskSlot, UITask } from '../../data/mock';

/** At or under this many minutes left the block warns. */
export const LOW_TIME_MINUTES = 15;

/** Used when an item has no usable estimate. */
const DEFAULT_MINUTES = 60;

const PRIORITY_ORDER: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };

/** Task first, then quest, then habit. Anything else (events) is never active. */
const KIND_RANK: Partial<Record<NonNullable<UITask['source']>, number>> = {
  task: 0,
  quest: 1,
  habit: 2,
};

/** Hours each named slot covers; outside these there is no slot. */
const SLOT_HOURS: Record<TaskSlot, [start: number, end: number]> = {
  morning: [6, 10],
  deep: [10, 13],
  afternoon: [13, 17],
  evening: [17, 22],
};

export interface ActiveWindow {
  startMs: number;
  endMs: number;
}

export interface ActiveItem {
  task: UITask;
  window: ActiveWindow;
  /** True when the item has no start time and borrows the whole current slot as its window. */
  slotOnly: boolean;
}

function rankOf(task: UITask): number {
  return KIND_RANK[task.source ?? 'task'] ?? Number.POSITIVE_INFINITY;
}

function compare(a: UITask, b: UITask): number {
  return (
    rankOf(a) - rankOf(b) || (PRIORITY_ORDER[a.priority] ?? 9) - (PRIORITY_ORDER[b.priority] ?? 9)
  );
}

const MAX_MINUTES = 24 * 60;
const CLOCK = /^(\d{1,2}):(\d{1,2})$/;

/** `[hours, minutes]` of a valid `H:M` / `HH:MM` time, or null for anything else. */
function parseClock(value: string | undefined): [number, number] | null {
  const match = value ? CLOCK.exec(value) : null;
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  return h <= 23 && m <= 59 ? [h, m] : null;
}

/** A start time that cannot be read counts as no start time: the slot stands in for it. */
function hasStartTime(task: UITask): boolean {
  return parseClock(task.startTime) !== null;
}

function timedWindow(task: UITask, now: Date): ActiveWindow | null {
  const clock = parseClock(task.startTime);
  if (!clock) return null;
  const start = new Date(now);
  start.setHours(clock[0], clock[1], 0, 0);
  // An estimate that is missing, zero, negative or not finite falls back; a huge one is capped.
  const minutes = Number.isFinite(task.est) && task.est > 0 ? task.est : DEFAULT_MINUTES;
  return {
    startMs: start.getTime(),
    endMs: start.getTime() + Math.min(minutes, MAX_MINUTES) * 60_000,
  };
}

function currentSlot(now: Date): TaskSlot | null {
  const h = now.getHours();
  const hit = (Object.entries(SLOT_HOURS) as [TaskSlot, [number, number]][]).find(
    ([, [start, end]]) => h >= start && h < end,
  );
  return hit ? hit[0] : null;
}

function slotWindow(slot: TaskSlot, now: Date): ActiveWindow {
  const [startHour, endHour] = SLOT_HOURS[slot];
  const start = new Date(now);
  start.setHours(startHour, 0, 0, 0);
  const end = new Date(now);
  end.setHours(endHour, 0, 0, 0);
  return { startMs: start.getTime(), endMs: end.getTime() };
}

/**
 * The item to show as "running now", or null. Considers today's unfinished tasks, quests and
 * habits. An item with a start time runs from it for its estimate; if none is running, an item
 * without a start time in the current slot stands in, with the slot as its window.
 */
export function resolveActive(tasks: UITask[], now: Date): ActiveItem | null {
  const nowMs = now.getTime();
  const candidates = tasks.filter((t) => t.day === 0 && !t.done && rankOf(t) !== Infinity);

  const timed = candidates
    .flatMap((task) => {
      const window = timedWindow(task, now);
      return window && nowMs >= window.startMs && nowMs < window.endMs ? [{ task, window }] : [];
    })
    .sort((a, b) => compare(a.task, b.task))[0];
  if (timed) return { ...timed, slotOnly: false };

  const slot = currentSlot(now);
  if (!slot) return null;
  const task = candidates.filter((t) => !hasStartTime(t) && t.slot === slot).sort(compare)[0];
  return task ? { task, window: slotWindow(slot, now), slotOnly: true } : null;
}

/** Share of the window still left: 1 at its start, 0 at its end, clamped. */
export function remainingFraction(window: ActiveWindow, nowMs: number): number {
  const total = window.endMs - window.startMs;
  if (total <= 0) return 0;
  return Math.min(1, Math.max(0, (window.endMs - nowMs) / total));
}

/** Whole minutes left, rounded up, never negative. */
export function remainingMinutes(window: ActiveWindow, nowMs: number): number {
  return Math.max(0, Math.ceil((window.endMs - nowMs) / 60_000));
}
