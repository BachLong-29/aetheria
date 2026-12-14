import type { EventDTO } from '@/types';
import type { Budget } from '@/types/finance';
import type { Habit } from '@/types/habit';

import {
  budgetPace,
  clampToWeek,
  taskDaysInWeek,
  collectMovedHabits,
  eventsOutsideWeek,
  stepAfterKey,
  defaultPlanWeek,
  habitGrid,
  habitsOutsideWeek,
  sortBudgets,
  weekMonths,
  weekStartOf,
} from './week-plan';

function habit(over: Partial<Habit>): Habit {
  return {
    id: 'h1',
    name: 'Run',
    schedule: [],
    tagId: 'habit',
    color: 'gold',
    icon: '◉',
    active: true,
    ...over,
  } as Habit;
}

function budget(over: Partial<Budget>): Budget {
  return {
    id: 'b1',
    categoryId: 'c1',
    categoryName: 'Food',
    month: '2026-12',
    limit: 1000,
    recurring: false,
    spent: 0,
    percentage: 0,
    ...over,
  } as Budget;
}

describe('weekStartOf', () => {
  it('returns the Monday of the week', () => {
    expect(weekStartOf('2026-12-10')).toBe('2026-12-07'); // Thursday
    expect(weekStartOf('2026-12-07')).toBe('2026-12-07'); // Monday
  });

  it('treats Sunday as the last day of its week', () => {
    expect(weekStartOf('2026-12-13')).toBe('2026-12-07');
  });

  it('crosses month and year ends', () => {
    expect(weekStartOf('2027-01-01')).toBe('2026-12-28');
    expect(weekStartOf('2026-12-02')).toBe('2026-11-30');
  });
});

describe('defaultPlanWeek', () => {
  it('opens next week on Sunday', () => {
    expect(defaultPlanWeek('2026-12-13')).toBe('2026-12-14');
  });

  it('opens the current week from Monday to Saturday', () => {
    expect(defaultPlanWeek('2026-12-07')).toBe('2026-12-07');
    expect(defaultPlanWeek('2026-12-12')).toBe('2026-12-07');
  });
});

describe('weekMonths', () => {
  it('lists one month when the week stays inside it', () => {
    expect(weekMonths('2026-12-07')).toEqual(['2026-12']);
  });

  it('lists both months when the week spans a month end', () => {
    expect(weekMonths('2026-11-30')).toEqual(['2026-11', '2026-12']);
    expect(weekMonths('2026-12-28')).toEqual(['2026-12', '2027-01']);
  });
});

describe('habitGrid', () => {
  const days = [
    '2026-12-07',
    '2026-12-08',
    '2026-12-09',
    '2026-12-10',
    '2026-12-11',
    '2026-12-12',
    '2026-12-13',
  ];

  it('puts each time on the weekdays it applies to', () => {
    const rows = habitGrid(
      [
        habit({
          schedule: [
            { days: ['mon', 'wed'], time: '07:00' },
            { days: ['wed', 'sun'], time: '19:30' },
          ],
        }),
      ],
      '2026-12-07',
    );
    expect(rows).toHaveLength(1);
    const cells = rows[0]?.cells ?? [];
    const byDate = Object.fromEntries(cells.map((c) => [c.date, c.times]));
    expect(cells.map((c) => c.date)).toEqual(days);
    expect(byDate['2026-12-07']).toEqual(['07:00']);
    expect(byDate['2026-12-08']).toEqual([]);
    expect(byDate['2026-12-09']).toEqual(['07:00', '19:30']);
    expect(byDate['2026-12-13']).toEqual(['19:30']);
  });

  it('leaves inactive habits out', () => {
    expect(habitGrid([habit({ active: false })], '2026-12-07')).toEqual([]);
  });
});

describe('budgetPace', () => {
  it('spreads what is left over the days left in the month, today included', () => {
    const pace = budgetPace(budget({ limit: 1000, spent: 400, month: '2026-12' }), '2026-12-22');
    expect(pace).toEqual({ remaining: 600, daysLeft: 10, perDay: 60 });
  });

  it('reports an overspent budget with nothing per day', () => {
    const pace = budgetPace(budget({ limit: 500, spent: 700, month: '2026-12' }), '2026-12-10');
    expect(pace.remaining).toBe(-200);
    expect(pace.perDay).toBe(0);
  });

  it('counts the whole month for a month that has not started', () => {
    expect(budgetPace(budget({ month: '2027-01' }), '2026-12-28').daysLeft).toBe(31);
  });

  it('has no days left for a month that is over', () => {
    expect(budgetPace(budget({ month: '2026-11' }), '2026-12-02').daysLeft).toBe(0);
  });
});

describe('sortBudgets', () => {
  it('puts the overall budget first, then the most used categories', () => {
    const sorted = sortBudgets([
      budget({ id: 'a', categoryId: 'c1', percentage: 40 }),
      budget({ id: 'b', categoryId: null, percentage: 10 }),
      budget({ id: 'c', categoryId: 'c2', percentage: 95 }),
    ]);
    expect(sorted.map((b) => b.id)).toEqual(['b', 'c', 'a']);
  });
});

describe('clampToWeek', () => {
  it('moves a day before the week to the first day of the week', () => {
    expect(clampToWeek('2026-12-03', '2026-12-07')).toBe('2026-12-07');
  });

  it('keeps a day that is inside the week', () => {
    expect(clampToWeek('2026-12-09', '2026-12-07')).toBe('2026-12-09');
  });
});

describe('collectMovedHabits', () => {
  it('reads a start date the API sends as a full ISO timestamp', () => {
    const moved = collectMovedHabits(
      [{ id: 't1', habitRef: 'h1', startDate: '2026-12-08T00:00:00.000Z' }],
      [{ sourceId: 't1', date: '2026-12-08', startTime: '08:00' }],
    );
    expect(moved.get('h1|2026-12-08')).toEqual(['08:00']);
  });

  it('lists the block times of the tasks standing in for a habit, per habit and day', () => {
    const moved = collectMovedHabits(
      [
        { id: 't1', habitRef: 'h1', startDate: '2026-12-08' },
        { id: 't2', habitRef: 'h1', startDate: '2026-12-08' },
        { id: 't3', startDate: '2026-12-08' },
      ],
      [
        { sourceId: 't1', date: '2026-12-08', startTime: '08:00' },
        { sourceId: 't2', date: '2026-12-08', startTime: '19:00' },
      ],
    );
    expect(moved.get('h1|2026-12-08')).toEqual(['08:00', '19:00']);
    expect(moved.size).toBe(1);
  });

  it('marks a moved day whose block is missing with a placeholder', () => {
    const moved = collectMovedHabits([{ id: 't1', habitRef: 'h1', startDate: '2026-12-08' }], []);
    expect(moved.get('h1|2026-12-08')).toEqual(['•']);
  });
});

describe('stepAfterKey', () => {
  it('moves one step with the arrow keys', () => {
    expect(stepAfterKey('ArrowRight', 2, 6)).toBe(3);
    expect(stepAfterKey('ArrowLeft', 2, 6)).toBe(1);
  });

  it('stays inside the first and last step', () => {
    expect(stepAfterKey('ArrowLeft', 0, 6)).toBe(0);
    expect(stepAfterKey('ArrowRight', 5, 6)).toBe(5);
  });

  it('ignores any other key', () => {
    expect(stepAfterKey('Enter', 2, 6)).toBeNull();
  });
});

describe('eventsOutsideWeek', () => {
  const rule = (id: string, title: string, seriesRef?: string) =>
    ({ id, title, seriesRef }) as unknown as EventDTO;

  it('lists the events with no occurrence in the week, by title', () => {
    const result = eventsOutsideWeek(
      [rule('a', 'Zumba'), rule('b', 'Raw'), rule('c', 'Chess')],
      [{ eventId: 'b' }],
    );
    expect(result.map((e) => e.id)).toEqual(['c', 'a']);
  });

  it('leaves out the rows that only replace one occurrence of a series', () => {
    const result = eventsOutsideWeek([rule('a', 'Raw'), rule('o', 'Raw', 'a')], []);
    expect(result.map((e) => e.id)).toEqual(['a']);
  });
});

describe('habitsOutsideWeek', () => {
  it('lists inactive habits and habits with no session this week, by name', () => {
    const list = habitsOutsideWeek(
      [
        habit({ id: 'on', name: 'On', schedule: [{ days: ['mon'], time: '07:00' }] }),
        habit({
          id: 'off',
          name: 'Zed',
          active: false,
          schedule: [{ days: ['mon'], time: '07:00' }],
        }),
        habit({ id: 'none', name: 'Abe', schedule: [] }),
      ],
      '2026-12-07',
    );
    expect(list.map((h) => h.id)).toEqual(['none', 'off']);
  });
});

describe('taskDaysInWeek', () => {
  const week = { from: '2026-12-14', to: '2026-12-20' };

  it('lists every day of the week the task has a session on', () => {
    const days = taskDaysInWeek(
      { id: 't1', startDate: '2026-12-19' },
      [
        { sourceId: 't1', date: '2026-12-19' },
        { sourceId: 't1', date: '2026-12-20' },
        { sourceId: 't2', date: '2026-12-16' },
      ],
      week.from,
      week.to,
    );
    expect(days).toEqual(['2026-12-19', '2026-12-20']);
  });

  it('ignores sessions outside the week', () => {
    const days = taskDaysInWeek(
      { id: 't1', startDate: '2026-12-19' },
      [{ sourceId: 't1', date: '2026-12-22' }],
      week.from,
      week.to,
    );
    expect(days).toEqual(['2026-12-19']);
  });

  it('falls back to the start day when the task has no session', () => {
    expect(
      taskDaysInWeek({ id: 't1', startDate: '2026-12-16T00:00:00.000Z' }, [], week.from, week.to),
    ).toEqual(['2026-12-16']);
  });

  it('puts a task that began before the week on the first day when it has no session', () => {
    expect(taskDaysInWeek({ id: 't1', startDate: '2026-12-10' }, [], week.from, week.to)).toEqual([
      '2026-12-14',
    ]);
  });

  it('gives no day to a task with neither a session nor a start date', () => {
    expect(taskDaysInWeek({ id: 't1' }, [], week.from, week.to)).toEqual([]);
  });
});
