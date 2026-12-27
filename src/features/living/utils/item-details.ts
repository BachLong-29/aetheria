import { HABIT_COINS, HABIT_XP, TASK_COINS, TASK_XP } from '@/constants/progress';
import type {
  CalendarItem,
  EventDTO,
  EventOccurrence,
  EventRecurrence,
  Habit,
  HabitDay,
  Quest,
  ScheduleBlock,
  Task,
  TaskStatus,
} from '@/types';

/** What the 3D world shows of an opened item. English, like the rest of the world. */
export interface ItemDetails {
  rows: { label: string; value: string }[];
  note: string | null;
  /** 0–100, tasks with planned sessions only */
  progress: number | null;
  sessions: { id: string; when: string; mins: number; status: ScheduleBlock['status'] }[];
  photos: string[];
}

/** The record behind a calendar item, with the names its ids point to. */
export type ItemSource = { category?: string } & (
  | {
      type: 'task';
      task: Task;
      sessions: readonly ScheduleBlock[];
      project?: string;
      dependsOn: readonly string[];
      replacesHabit?: string;
    }
  | { type: 'habit'; habit: Habit }
  | { type: 'quest'; quest: Quest }
  | { type: 'event'; occurrence: EventOccurrence; rule?: EventDTO }
);

const TASK_STATUS: Record<TaskStatus, string> = {
  todo: 'To do',
  in_progress: 'In progress',
  pending: 'Pending',
  waiting: 'Waiting',
  done: 'Done',
};

const WEEK: HabitDay[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Reads only the day part, so a stored midnight in UTC never slips to the day before. */
function dateText(value: string): string {
  const [y, m, d] = value.slice(0, 10).split('-').map(Number);
  return new Date(y ?? 0, (m ?? 1) - 1, d ?? 1).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/** An instant, shown on the person's own clock. */
const instantText = (value: string) =>
  new Date(value).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });

export function minutesText(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return [h && `${h}h`, m && `${m}m`].filter(Boolean).join(' ') || '0m';
}

function daysText(days: readonly HabitDay[]): string {
  if (days.length === 7) return 'Every day';
  return WEEK.filter((day) => days.includes(day))
    .map(capitalize)
    .join(', ');
}

function recurrenceText({ freq, days, dayOfMonth, interval }: EventRecurrence): string {
  const unit = freq === 'weekly' ? 'week' : 'month';
  const every = interval > 1 ? `Every ${interval} ${unit}s` : `Every ${unit}`;
  if (freq === 'monthly') return dayOfMonth ? `${every} on day ${dayOfMonth}` : every;
  return days?.length ? `${every} on ${daysText(days)}` : every;
}

const rewardText = (xp: number, coins: number) => `${xp} EXP · ${coins} coins`;

/** Rows without a value are left out, so nothing is shown as empty. */
export function toItemDetails(item: CalendarItem, source: ItemSource): ItemDetails {
  const range =
    item.startTime && item.endTime && item.endTime !== item.startTime
      ? `${item.startTime}–${item.endTime}`
      : item.startTime;
  const rows: [string, string | false | null | undefined][] = [
    ['Type', capitalize(source.type)],
    ['When', [dateText(item.date), range].filter(Boolean).join(' · ')],
  ];
  const details: ItemDetails = { rows: [], note: null, progress: null, sessions: [], photos: [] };

  switch (source.type) {
    case 'task': {
      const { task, sessions } = source;
      const planned = sessions.reduce((sum, s) => sum + s.duration, 0);
      const worked = sessions.reduce((sum, s) => sum + (s.status === 'done' ? s.duration : 0), 0);
      const start = task.startDate?.slice(0, 10);
      const end = task.endDate?.slice(0, 10);
      rows.push(
        ['Status', TASK_STATUS[task.status]],
        ['Category', source.category],
        ['Project', source.project],
        ['Estimate', task.duration ? minutesText(task.duration) : null],
        ['Starts', start && dateText(start)],
        ['Due', end && dateText(end)],
        ['Waits for', source.dependsOn.join(', ')],
        ['Replaces habit', source.replacesHabit],
        ['Put off because', task.deferReason],
        ['Reward', rewardText(TASK_XP, TASK_COINS)],
        ['Created', instantText(task.createdAt)],
      );
      details.note = task.note?.trim() || null;
      details.photos = (task.attachments ?? []).filter((url) => /^https?:\/\//i.test(url));
      if (planned > 0) {
        details.progress = task.status === 'done' ? 100 : Math.round((worked / planned) * 100);
      }
      details.sessions = [...sessions]
        .sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`))
        .map((s) => ({
          id: s.id,
          when: `${dateText(s.date)} · ${s.startTime}`,
          mins: s.duration,
          status: s.status,
        }));
      break;
    }
    case 'habit': {
      const { habit } = source;
      const status = { done: 'Done', missed: 'Missed', planned: 'Not done yet' }[item.status];
      rows.push(
        ['Status', status],
        ['Category', source.category],
        ['Repeats', habit.schedule.map((s) => `${daysText(s.days)} at ${s.time}`).join('\n')],
        ['Estimate', habit.duration ? minutesText(habit.duration) : null],
        ['Takes up your time', habit.busy ? 'Yes' : 'No'],
        ['Reward', rewardText(HABIT_XP, HABIT_COINS)],
        ['Created', instantText(habit.createdAt)],
      );
      details.note = habit.note?.trim() || null;
      break;
    }
    case 'quest': {
      const { quest } = source;
      rows.push(
        ['Status', quest.done ? 'Done' : 'Not done yet'],
        ['Rank', quest.difficulty],
        ['Kind', capitalize(quest.type)],
        ['Due', [dateText(quest.dueDate), quest.dueTime].filter(Boolean).join(' · ')],
        ['Tags', quest.tags.join(', ')],
        ['Reward', rewardText(quest.xp, quest.coins)],
        ['Completed', quest.completedAt && instantText(quest.completedAt)],
        ['Created', instantText(quest.createdAt)],
      );
      details.note = quest.desc.trim() || null;
      break;
    }
    case 'event': {
      const { occurrence, rule } = source;
      rows.push(
        ['Length', occurrence.duration > 0 && minutesText(occurrence.duration)],
        ['Category', source.category],
        ['Repeats', rule?.recurrence ? recurrenceText(rule.recurrence) : 'Does not repeat'],
        ['Until', rule?.recurrence && rule.endDate && dateText(rule.endDate)],
        ['Takes up your time', occurrence.busy ? 'Yes' : 'No'],
        ['Changed', occurrence.isOverride && 'Only this day differs from the series'],
        ['Created', rule && instantText(rule.createdAt)],
      );
      details.note = occurrence.note?.trim() || null;
    }
  }

  details.rows = rows.flatMap(([label, value]) => (value ? [{ label, value }] : []));
  return details;
}
