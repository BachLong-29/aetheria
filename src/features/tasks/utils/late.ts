import type { UITask } from '../data/mock';
import { toLocalDate } from './date.utils';

/** A habit with no estimate is given this long before it counts as late. */
export const DEFAULT_HABIT_MINUTES = 30;

const CLOCK = /^(\d{1,2}):(\d{2})$/;
const END_OF_DAY = 24 * 60 - 1;

/**
 * Whether a card of today is past the end of its slot and still open: the hour it was set for
 * plus its estimate, so a 10:00 task of 30 minutes is late from 10:30. A habit with no estimate
 * gets `DEFAULT_HABIT_MINUTES`; a quest due at an hour is late right after it; a slot that runs
 * past midnight ends with its day.
 *
 * Never late: events (nothing to finish), done or cancelled cards, other days, and cards with no
 * hour to compare against. A day already gone by is "missed", which the server already says.
 */
export function isLateTask(
  task: Pick<
    UITask,
    'source' | 'done' | 'cancelled' | 'day' | 'date' | 'startTime' | 'est' | 'slotMinutes'
  >,
  now: Date = new Date(),
): boolean {
  if (task.source === 'event' || task.done || task.cancelled) return false;
  // The card's own date against the clock's date: across midnight either one can be a day behind,
  // and comparing hours alone would then read 23:59 as past every slot of the new day.
  const isToday = task.date ? task.date === toLocalDate(now) : task.day === 0;
  if (!isToday) return false;
  const match = task.startTime ? CLOCK.exec(task.startTime) : null;
  if (!match) return false;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return false;

  const start = hours * 60 + minutes;
  // The slot's own length when the card knows it; `est` is only what the card shows, and the
  // adapters pad it (an hour for a quest, 15 minutes for a habit) when nothing was set.
  const own = task.slotMinutes ?? task.est;
  const length = task.source === 'habit' && own <= 0 ? DEFAULT_HABIT_MINUTES : own;
  const end = Math.min(start + Math.max(length, 0), END_OF_DAY);
  return now.getHours() * 60 + now.getMinutes() >= end;
}
