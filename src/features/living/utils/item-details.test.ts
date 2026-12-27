import type { CalendarItem, EventDTO, EventOccurrence, Habit, Quest, Task } from '@/types';

import { minutesText, toItemDetails } from './item-details';

const CREATED = '2026-12-01T03:00:00.000Z';

const item = (patch: Partial<CalendarItem> = {}): CalendarItem => ({
  id: 'block:1',
  title: 'Apply job',
  date: '2026-12-27',
  startTime: '21:00',
  endTime: '21:30',
  duration: 30,
  status: 'planned',
  sourceType: 'task',
  sourceId: '1',
  icon: '📜',
  color: 'gold',
  ...patch,
});

const task = (patch: Partial<Task> = {}): Task => ({
  id: '1',
  userId: 'u',
  name: 'Apply job',
  tagId: 'c',
  color: 'gold',
  icon: '📜',
  status: 'in_progress',
  attachments: [],
  dependencies: [],
  active: true,
  createdAt: CREATED,
  updatedAt: CREATED,
  ...patch,
});

const session = (id: string, date: string, status: 'planned' | 'done') => ({
  id,
  userId: 'u',
  sourceType: 'task' as const,
  sourceId: '1',
  date,
  startTime: '21:00',
  duration: 30,
  status,
  createdAt: CREATED,
  updatedAt: CREATED,
});

const values = (details: ReturnType<typeof toItemDetails>) =>
  Object.fromEntries(details.rows.map((row) => [row.label, row.value]));

describe('toItemDetails', () => {
  it('describes a task with its project, sessions in order and progress', () => {
    const details = toItemDetails(item(), {
      type: 'task',
      task: task({
        note: ' Send the CV ',
        duration: 90,
        startDate: '2026-12-27T00:00:00.000Z',
        attachments: ['https://x.test/a.png', 'javascript:alert(1)'],
      }),
      sessions: [session('b', '2026-12-28', 'planned'), session('a', '2026-12-27', 'done')],
      category: 'Work',
      project: 'Interview',
      dependsOn: ['Write CV', 'Get photo'],
    });
    expect(values(details)).toMatchObject({
      Type: 'Task',
      When: 'Sun, Dec 27, 2026 · 21:00–21:30',
      Status: 'In progress',
      Category: 'Work',
      Project: 'Interview',
      Estimate: '1h 30m',
      Starts: 'Sun, Dec 27, 2026',
      'Waits for': 'Write CV, Get photo',
    });
    expect(details.note).toBe('Send the CV');
    expect(details.progress).toBe(50);
    expect(details.sessions.map((s) => s.id)).toEqual(['a', 'b']);
    expect(details.photos).toEqual(['https://x.test/a.png']);
  });

  it('leaves out what a task does not have', () => {
    const details = toItemDetails(item(), {
      type: 'task',
      task: task(),
      sessions: [],
      dependsOn: [],
    });
    expect(Object.keys(values(details))).toEqual(['Type', 'When', 'Status', 'Reward', 'Created']);
    expect(details.progress).toBeNull();
  });

  it('lists every time a habit repeats', () => {
    const habit: Habit = {
      id: 'h',
      userId: 'u',
      name: 'Run',
      schedule: [
        { days: ['wed', 'mon'], time: '06:00' },
        { days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], time: '19:00' },
      ],
      tagId: 'c',
      color: 'mint',
      icon: '🏃',
      active: true,
      createdAt: CREATED,
      updatedAt: CREATED,
    };
    const details = toItemDetails(item({ sourceType: 'habit', status: 'missed' }), {
      type: 'habit',
      habit,
    });
    expect(values(details)).toMatchObject({
      Status: 'Missed',
      Repeats: 'Mon, Wed at 06:00\nEvery day at 19:00',
      'Takes up your time': 'No',
    });
  });

  it('shows the rank and the due hour of a quest', () => {
    const quest: Quest = {
      id: 'q',
      userId: 'u',
      title: 'Boss',
      desc: '',
      type: 'focus',
      difficulty: 'S',
      xp: 150,
      coins: 40,
      done: false,
      tags: ['big'],
      dueDate: '2026-12-27T00:00:00.000Z',
      dueTime: '21:00',
      createdAt: CREATED,
      updatedAt: CREATED,
    };
    const details = toItemDetails(item({ sourceType: 'quest' }), { type: 'quest', quest });
    expect(values(details)).toMatchObject({
      Rank: 'S',
      Due: 'Sun, Dec 27, 2026 · 21:00',
      Tags: 'big',
      Reward: '150 EXP · 40 coins',
    });
    expect(details.note).toBeNull();
  });

  it('puts the repeat rule of an event in words', () => {
    const occurrence = { duration: 60, busy: true, isOverride: false, note: 'WWE' };
    const rule = (recurrence?: EventDTO['recurrence']) =>
      ({ createdAt: CREATED, recurrence }) as EventDTO;
    const repeats = (recurrence?: EventDTO['recurrence']) =>
      values(
        toItemDetails(item({ sourceType: 'event' }), {
          type: 'event',
          occurrence: occurrence as EventOccurrence,
          rule: rule(recurrence),
        }),
      ).Repeats;
    expect(repeats({ freq: 'weekly', days: ['sat'], interval: 1 })).toBe('Every week on Sat');
    expect(repeats({ freq: 'monthly', dayOfMonth: 5, interval: 2 })).toBe(
      'Every 2 months on day 5',
    );
    expect(repeats()).toBe('Does not repeat');
  });
});

it('writes minutes as hours and minutes', () => {
  expect([minutesText(30), minutesText(60), minutesText(95)]).toEqual(['30m', '1h', '1h 35m']);
});
