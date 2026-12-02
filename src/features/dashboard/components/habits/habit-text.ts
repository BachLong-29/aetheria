import { ALL_HABIT_DAYS, HABIT_DAY_SHORT } from '../../constants';
import type { Habit, HabitDay } from '../../types';

/** `Mo·We·Fr 06:30 / Sa 08:00` — every slot of the schedule on one line. */
export function buildScheduleText(habit: Habit): string {
  if (!habit.schedule?.length) return '–';
  return habit.schedule
    .map((e) => {
      const days = [...e.days]
        .sort(
          (a, b) => ALL_HABIT_DAYS.indexOf(a as HabitDay) - ALL_HABIT_DAYS.indexOf(b as HabitDay),
        )
        .map((d) => HABIT_DAY_SHORT[d as HabitDay] ?? d)
        .join('·');
      return `${days} ${e.time}`;
    })
    .join(' / ');
}
