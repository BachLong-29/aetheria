import { shiftDay, weekDaysOf } from '@/features/dashboard/components/schedule/week-strip';
import type { EventDTO } from '@/types';
import type { Budget } from '@/types/finance';
import type { Habit, HabitDay } from '@/types/habit';

const HABIT_DAYS: HabitDay[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

function parts(date: string): [number, number, number] {
  const [y = 1970, m = 1, d = 1] = date.split('-').map(Number);
  return [y, m, d];
}

/** 0 = Sunday … 6 = Saturday, read in local time so a UTC parse cannot move the day. */
function weekdayOf(date: string): number {
  const [y, m, d] = parts(date);
  return new Date(y, m - 1, d).getDay();
}

/** The Monday of the week `date` (`YYYY-MM-DD`) falls in; Sunday closes its week. */
export function weekStartOf(date: string): string {
  const day = weekdayOf(date);
  return shiftDay(date, day === 0 ? -6 : 1 - day);
}

/** Sunday plans the week ahead; Monday to Saturday plan the week already running. */
export function defaultPlanWeek(today: string): string {
  return weekdayOf(today) === 0 ? shiftDay(today, 1) : weekStartOf(today);
}

/** The `YYYY-MM` months a week touches, in order: one, or two when it crosses a month end. */
export function weekMonths(weekStart: string): string[] {
  const months: string[] = [];
  for (const day of weekDaysOf(weekStart)) {
    const month = day.slice(0, 7);
    if (!months.includes(month)) months.push(month);
  }
  return months;
}

export interface HabitGridRow {
  habit: Habit;
  cells: { date: string; times: string[] }[];
}

/** One row per active habit, one cell per day of the week with that day's times, earliest first. */
export function habitGrid(habits: readonly Habit[], weekStart: string): HabitGridRow[] {
  const days = weekDaysOf(weekStart);
  return habits
    .filter((h) => h.active)
    .map((habit) => ({
      habit,
      cells: days.map((date) => {
        const dow = HABIT_DAYS[weekdayOf(date)];
        const times = habit.schedule
          .filter((entry) => dow !== undefined && entry.days.includes(dow))
          .map((entry) => entry.time)
          .sort();
        return { date, times };
      }),
    }));
}

/**
 * Habits the grid does not show: inactive ones, and active ones with no session this week. Listed
 * by name so one can still be found and edited.
 */
export function habitsOutsideWeek(habits: readonly Habit[], weekStart: string): Habit[] {
  const shown = new Set(
    habitGrid(habits, weekStart)
      .filter((row) => row.cells.some((cell) => cell.times.length > 0))
      .map((row) => row.habit.id),
  );
  return habits.filter((h) => !shown.has(h.id)).sort((a, b) => a.name.localeCompare(b.name));
}

export interface BudgetPace {
  /** `limit - spent`; negative once the budget is overspent. */
  remaining: number;
  /** Days of the budget's month still ahead, today included. */
  daysLeft: number;
  /** What can be spent each remaining day; 0 when nothing is left or no day is. */
  perDay: number;
}

function daysInMonth(month: string): number {
  const [y, m] = month.split('-').map(Number);
  return new Date(y ?? 1970, m ?? 1, 0).getDate();
}

export function budgetPace(budget: Budget, today: string): BudgetPace {
  const remaining = budget.limit - budget.spent;
  const thisMonth = today.slice(0, 7);
  let daysLeft: number;
  if (budget.month > thisMonth) daysLeft = daysInMonth(budget.month);
  else if (budget.month < thisMonth) daysLeft = 0;
  else daysLeft = daysInMonth(budget.month) - parts(today)[2] + 1;
  const perDay = remaining > 0 && daysLeft > 0 ? Math.floor(remaining / daysLeft) : 0;
  return { remaining, daysLeft, perDay };
}

/** The overall budget first, then categories from the most used to the least. */
export function sortBudgets(budgets: readonly Budget[]): Budget[] {
  return [...budgets].sort((a, b) => {
    if ((a.categoryId === null) !== (b.categoryId === null)) return a.categoryId === null ? -1 : 1;
    return b.percentage - a.percentage;
  });
}

/** A task that began before the week is listed on the week's first day, not on a day outside it. */
export const clampToWeek = (day: string, weekFrom: string): string =>
  day < weekFrom ? weekFrom : day;

/**
 * The days of `from..to` a task is listed on: each day it has a session on, so a task worked on
 * over two days shows up on both. A task with no session in the week is listed once, on its
 * start day (the week's first day if it began earlier).
 */
export function taskDaysInWeek(
  task: { id: string; startDate?: string },
  blocks: readonly { sourceId: string; date: string }[],
  from: string,
  to: string,
): string[] {
  const days = new Set(
    blocks
      .filter((b) => b.sourceId === task.id)
      .map((b) => b.date.slice(0, 10))
      .filter((day) => day >= from && day <= to),
  );
  if (days.size === 0 && task.startDate) days.add(clampToWeek(task.startDate.slice(0, 10), from));
  return [...days].sort();
}

/**
 * The times a habit was moved to, by `habitId|date`. A task that points back at a habit takes
 * that whole day over, so these replace the habit's own times for the day. A moved day whose
 * block is missing still shows up, as `•`.
 */
export function collectMovedHabits(
  tasks: readonly { id: string; habitRef?: string; startDate?: string }[],
  blocks: readonly { sourceId: string; date: string; startTime: string }[],
): Map<string, string[]> {
  const moved = new Map<string, string[]>();
  for (const task of tasks) {
    if (!task.habitRef || !task.startDate) continue;
    // The API may send a full timestamp; a day is its first ten characters.
    const day = task.startDate.slice(0, 10);
    const key = `${task.habitRef}|${day}`;
    const block = blocks.find((b) => b.sourceId === task.id && b.date.slice(0, 10) === day);
    moved.set(key, [...(moved.get(key) ?? []), block?.startTime ?? '•']);
  }
  for (const [key, times] of moved) moved.set(key, [...times].sort());
  return moved;
}

/** The step an arrow key leads to, kept inside `0..count-1`; null for any other key. */
export function stepAfterKey(key: string, step: number, count: number): number | null {
  if (key === 'ArrowRight') return Math.min(count - 1, step + 1);
  if (key === 'ArrowLeft') return Math.max(0, step - 1);
  return null;
}

/**
 * Events that do not happen in the shown week, by title: the ones to look through when one is on
 * the wrong date and so missing from the week. Rows that only replace one occurrence of a
 * series are not events of their own and are left out.
 */
export function eventsOutsideWeek(
  rules: readonly EventDTO[],
  occurrences: readonly { eventId: string }[],
): EventDTO[] {
  const inWeek = new Set(occurrences.map((o) => o.eventId));
  return rules
    .filter((rule) => !rule.seriesRef && !inWeek.has(rule.id))
    .sort((a, b) => a.title.localeCompare(b.title));
}
