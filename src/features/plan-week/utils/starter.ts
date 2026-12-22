import { shiftDay, weekDaysOf } from '@/features/dashboard/components/schedule/week-strip';
import type { TaskColor } from '@/types/task';

import { weekStartOf } from './week-plan';

/** The fields of a task the starter reads; a full `Task` satisfies it. */
export interface StarterSource {
  id: string;
  name: string;
  tagId: string;
  color: TaskColor;
  icon: string;
  duration?: number;
  startDate?: string;
  endDate?: string;
  habitRef?: string;
}

/** One task the starter proposes to create, before the user keeps or drops it. */
export interface StarterRow {
  /** Unique within one proposal; keys the checkbox. */
  key: string;
  name: string;
  tagId: string;
  color: TaskColor;
  icon: string;
  duration?: number;
  /** `YYYY-MM-DD` of the day the task starts. */
  date: string;
  /** Set only for a task that runs over several days. */
  endDate?: string;
}

/** How many weeks back the suggestion looks, and how many of them a task must show up in. */
export const HISTORY_WEEKS = 4;
export const MIN_REPEAT_WEEKS = 2;

/** Whole days from `from` to `to` (both `YYYY-MM-DD`); negative when `to` is earlier. */
function daysBetween(from: string, to: string): number {
  const ms = (d: string) => {
    const [y = 1970, m = 1, day = 1] = d.split('-').map(Number);
    return Date.UTC(y, m - 1, day);
  };
  return Math.round((ms(to) - ms(from)) / 86_400_000);
}

const dayOf = (date: string): string => date.slice(0, 10);

/** A task that stands in for one habit occurrence belongs to the habit, not to the starter. */
const isOwn = (task: StarterSource): boolean => !task.habitRef;

/** True when the week holds no task of its own. */
export function isWeekEmpty(tasks: readonly StarterSource[]): boolean {
  return !tasks.some(isOwn);
}

function byDate(a: StarterRow, b: StarterRow): number {
  return a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
}

/**
 * Last week's own tasks moved to the same weekday of the week starting `weekStart`. A task that
 * began before last week lands on the first day; a task over several days keeps its length.
 */
export function copyLastWeek(tasks: readonly StarterSource[], weekStart: string): StarterRow[] {
  const prevStart = shiftDay(weekStart, -7);
  const prevEnd = shiftDay(weekStart, -1);
  const rows: StarterRow[] = [];
  for (const task of tasks) {
    if (!isOwn(task) || !task.startDate) continue;
    const start = dayOf(task.startDate);
    const end = task.endDate ? dayOf(task.endDate) : start;
    // Not part of last week at all: the caller may hand over a longer stretch of history.
    if (start > prevEnd || end < prevStart) continue;
    const offset = Math.min(6, Math.max(0, daysBetween(prevStart, start)));
    const effectiveStart = shiftDay(prevStart, offset);
    const span = task.endDate ? Math.max(0, daysBetween(effectiveStart, dayOf(task.endDate))) : 0;
    const date = shiftDay(weekStart, offset);
    rows.push({
      key: `copy-${task.id}`,
      name: task.name,
      tagId: task.tagId,
      color: task.color,
      icon: task.icon,
      duration: task.duration,
      date,
      ...(span > 0 ? { endDate: shiftDay(date, span) } : {}),
    });
  }
  return rows.sort(byDate);
}

/**
 * Tasks that came back on the same weekday in at least `MIN_REPEAT_WEEKS` of the `HISTORY_WEEKS`
 * weeks before `weekStart`, proposed for that weekday of the planned week. Names match ignoring
 * case and surrounding spaces; the details come from the latest occurrence.
 */
export function suggestFromHistory(
  history: readonly StarterSource[],
  weekStart: string,
): StarterRow[] {
  const from = shiftDay(weekStart, -7 * HISTORY_WEEKS);
  const to = shiftDay(weekStart, -1);

  const groups = new Map<string, { weeks: Set<string>; latest: StarterSource; offset: number }>();
  for (const task of history) {
    if (!isOwn(task) || !task.startDate) continue;
    const start = dayOf(task.startDate);
    if (start < from || start > to) continue;
    const week = weekStartOf(start);
    const offset = daysBetween(week, start);
    const key = `${task.name.trim().toLowerCase()}|${offset}`;
    const group = groups.get(key);
    if (!group) {
      groups.set(key, { weeks: new Set([week]), latest: task, offset });
      continue;
    }
    group.weeks.add(week);
    if (start >= dayOf(group.latest.startDate ?? '')) group.latest = task;
  }

  const rows: StarterRow[] = [];
  for (const [key, group] of groups) {
    if (group.weeks.size < MIN_REPEAT_WEEKS) continue;
    const { latest } = group;
    rows.push({
      key: `suggest-${key}`,
      name: latest.name.trim(),
      tagId: latest.tagId,
      color: latest.color,
      icon: latest.icon,
      duration: latest.duration,
      date: shiftDay(weekStart, group.offset),
    });
  }
  return rows.sort(byDate);
}

/** Light-week task length, in minutes. */
export const LIGHT_MINUTES = 5;

/** One short task a day, named from `titles` (one per day, Monday first), all in one category. */
export function lightWeek(
  titles: readonly string[],
  weekStart: string,
  look: { tagId: string; color: TaskColor; icon: string },
): StarterRow[] {
  const days = weekDaysOf(weekStart);
  return titles.slice(0, days.length).map((name, i) => ({
    key: `light-${i}`,
    name,
    tagId: look.tagId,
    color: look.color,
    icon: look.icon,
    duration: LIGHT_MINUTES,
    date: days[i] ?? weekStart,
  }));
}

/**
 * Runs `create` for each row, one after another. A row that throws does not stop the rest; the
 * rows that failed come back so they can be tried again.
 */
export async function createRows(
  rows: readonly StarterRow[],
  create: (row: StarterRow) => Promise<unknown>,
): Promise<StarterRow[]> {
  const failed: StarterRow[] = [];
  for (const row of rows) {
    try {
      await create(row);
    } catch {
      failed.push(row);
    }
  }
  return failed;
}
