import {
  copyLastWeek,
  createRows,
  isWeekEmpty,
  lightWeek,
  suggestFromHistory,
  type StarterSource,
} from './starter';

// 2026-12-21 is a Monday. The week being planned runs 2026-12-21 .. 2026-12-27.
const WEEK = '2026-12-21';

function task(over: Partial<StarterSource>): StarterSource {
  return {
    id: 't1',
    name: 'Read',
    tagId: 'tag1',
    color: 'gold',
    icon: '📖',
    duration: 30,
    startDate: '2026-12-14',
    ...over,
  };
}

describe('isWeekEmpty', () => {
  it('is true with no tasks', () => {
    expect(isWeekEmpty([])).toBe(true);
  });

  it('ignores tasks that stand in for a habit occurrence', () => {
    expect(isWeekEmpty([task({ habitRef: 'h1' })])).toBe(true);
  });

  it('is false once a task of its own exists', () => {
    expect(isWeekEmpty([task({ habitRef: 'h1' }), task({ id: 't2' })])).toBe(false);
  });
});

describe('copyLastWeek', () => {
  it('moves each task to the same weekday of the planned week', () => {
    const rows = copyLastWeek([task({ startDate: '2026-12-16' })], WEEK);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ name: 'Read', date: '2026-12-23', duration: 30 });
  });

  it('skips habit stand-ins and tasks with no start date', () => {
    const rows = copyLastWeek(
      [
        task({ id: 'a', habitRef: 'h1' }),
        task({ id: 'b', startDate: undefined }),
        task({ id: 'c', name: 'Keep' }),
      ],
      WEEK,
    );
    expect(rows.map((r) => r.name)).toEqual(['Keep']);
  });

  it('keeps the span of a task that runs over several days', () => {
    const rows = copyLastWeek([task({ startDate: '2026-12-15', endDate: '2026-12-17' })], WEEK);
    expect(rows[0]).toMatchObject({ date: '2026-12-22', endDate: '2026-12-24' });
  });

  it('puts a task that began before last week on the first day', () => {
    const rows = copyLastWeek([task({ startDate: '2026-12-10', endDate: '2026-12-15' })], WEEK);
    expect(rows[0]?.date).toBe(WEEK);
  });

  it('gives every row its own key, even for two tasks with the same name and day', () => {
    const rows = copyLastWeek(
      [task({ id: 'a', startDate: '2026-12-14' }), task({ id: 'b', startDate: '2026-12-14' })],
      WEEK,
    );
    expect(new Set(rows.map((r) => r.key)).size).toBe(2);
  });

  it('skips tasks that do not touch last week', () => {
    const rows = copyLastWeek(
      [task({ id: 'old', startDate: '2026-12-07' }), task({ id: 'new', startDate: '2026-12-22' })],
      WEEK,
    );
    expect(rows).toEqual([]);
  });

  it('sorts rows by date', () => {
    const rows = copyLastWeek(
      [
        task({ id: 'a', name: 'Late', startDate: '2026-12-20' }),
        task({ id: 'b', name: 'Early', startDate: '2026-12-14' }),
      ],
      WEEK,
    );
    expect(rows.map((r) => r.name)).toEqual(['Early', 'Late']);
  });
});

describe('suggestFromHistory', () => {
  it('suggests a task seen on the same weekday in two different weeks', () => {
    const rows = suggestFromHistory(
      [task({ id: 'a', startDate: '2026-12-14' }), task({ id: 'b', startDate: '2026-12-07' })],
      WEEK,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ name: 'Read', date: WEEK });
  });

  it('ignores a task seen in only one week', () => {
    expect(suggestFromHistory([task({ startDate: '2026-12-14' })], WEEK)).toEqual([]);
  });

  it('does not count two tasks of the same week as a repeat', () => {
    const rows = suggestFromHistory(
      [task({ id: 'a', startDate: '2026-12-14' }), task({ id: 'b', startDate: '2026-12-14' })],
      WEEK,
    );
    expect(rows).toEqual([]);
  });

  it('keeps different weekdays apart', () => {
    const rows = suggestFromHistory(
      [task({ id: 'a', startDate: '2026-12-14' }), task({ id: 'b', startDate: '2026-12-08' })],
      WEEK,
    );
    expect(rows).toEqual([]);
  });

  it('matches names ignoring case and surrounding spaces', () => {
    const rows = suggestFromHistory(
      [
        task({ id: 'a', name: 'Read ', startDate: '2026-12-14' }),
        task({ id: 'b', name: 'read', startDate: '2026-12-07' }),
      ],
      WEEK,
    );
    expect(rows).toHaveLength(1);
  });

  it('only looks at the four weeks before the planned one', () => {
    const rows = suggestFromHistory(
      [
        task({ id: 'a', startDate: '2026-11-16' }),
        task({ id: 'b', startDate: '2026-11-09' }),
        task({ id: 'c', startDate: '2026-12-28' }),
        task({ id: 'd', startDate: '2026-12-21' }),
      ],
      WEEK,
    );
    expect(rows).toEqual([]);
  });

  it('ignores habit stand-ins', () => {
    const rows = suggestFromHistory(
      [
        task({ id: 'a', habitRef: 'h', startDate: '2026-12-14' }),
        task({ id: 'b', habitRef: 'h', startDate: '2026-12-07' }),
      ],
      WEEK,
    );
    expect(rows).toEqual([]);
  });

  it('takes the details of the most recent occurrence', () => {
    const rows = suggestFromHistory(
      [
        task({ id: 'a', startDate: '2026-12-07', duration: 15, icon: '📕' }),
        task({ id: 'b', startDate: '2026-12-14', duration: 45, icon: '📖' }),
      ],
      WEEK,
    );
    expect(rows[0]).toMatchObject({ duration: 45, icon: '📖' });
  });
});

describe('lightWeek', () => {
  const titles = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];

  it('makes one 5-minute task per day of the week', () => {
    const rows = lightWeek(titles, WEEK, { tagId: 'tag1', color: 'mint', icon: '🌱' });
    expect(rows.map((r) => r.date)).toEqual([
      '2026-12-21',
      '2026-12-22',
      '2026-12-23',
      '2026-12-24',
      '2026-12-25',
      '2026-12-26',
      '2026-12-27',
    ]);
    expect(rows.every((r) => r.duration === 5)).toBe(true);
    expect(rows.map((r) => r.name)).toEqual(titles);
    expect(rows[0]).toMatchObject({ tagId: 'tag1', color: 'mint', icon: '🌱' });
  });

  it('gives every row its own key', () => {
    const rows = lightWeek(titles, WEEK, { tagId: 't', color: 'mint', icon: '🌱' });
    expect(new Set(rows.map((r) => r.key)).size).toBe(7);
  });

  it('stops at the number of titles given', () => {
    const rows = lightWeek(['a', 'b'], WEEK, { tagId: 't', color: 'mint', icon: '🌱' });
    expect(rows).toHaveLength(2);
  });
});

describe('createRows', () => {
  const rows = lightWeek(['a', 'b', 'c'], WEEK, { tagId: 't', color: 'mint', icon: '🌱' });

  it('creates every row in order and returns none failed', async () => {
    const seen: string[] = [];
    const failed = await createRows(rows, async (row) => {
      seen.push(row.name);
    });
    expect(seen).toEqual(['a', 'b', 'c']);
    expect(failed).toEqual([]);
  });

  it('keeps going after a failure and returns exactly the rows that failed', async () => {
    const seen: string[] = [];
    const failed = await createRows(rows, async (row) => {
      seen.push(row.name);
      if (row.name === 'b') throw new Error('boom');
    });
    expect(seen).toEqual(['a', 'b', 'c']);
    expect(failed.map((r) => r.name)).toEqual(['b']);
  });

  it('runs one at a time', async () => {
    let running = 0;
    let peak = 0;
    await createRows(rows, async () => {
      running += 1;
      peak = Math.max(peak, running);
      await Promise.resolve();
      running -= 1;
    });
    expect(peak).toBe(1);
  });
});
