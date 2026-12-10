import { foldStreak, planSettle, runBatches, shiftDay } from './streak-plan';
import type { DayState } from './streak-plan';

describe('planSettle', () => {
  const base = { today: '2026-12-10', createdDay: '2026-01-01', streak: 5 };

  it('has nothing to settle when yesterday is already settled', () => {
    expect(planSettle({ ...base, lastActiveDay: '2026-12-09' })).toBeNull();
  });

  it('has nothing to settle when the last settled day is today (counted by the old rule)', () => {
    expect(planSettle({ ...base, lastActiveDay: '2026-12-10' })).toBeNull();
  });

  it('settles from the day after the last settled day up to yesterday', () => {
    expect(planSettle({ ...base, lastActiveDay: '2026-12-07' })).toEqual({
      from: '2026-12-08',
      to: '2026-12-09',
      streak: 5,
    });
  });

  it('settles a user never settled before from the day they were created', () => {
    expect(planSettle({ ...base, createdDay: '2026-12-07', lastActiveDay: undefined })).toEqual({
      from: '2026-12-07',
      to: '2026-12-09',
      streak: 5,
    });
  });

  it('has nothing to settle for a profile created today', () => {
    expect(planSettle({ ...base, createdDay: '2026-12-10', lastActiveDay: undefined })).toBeNull();
  });

  it('resets and scans only the last 62 days after a longer silence', () => {
    const plan = planSettle({ ...base, lastActiveDay: '2026-01-01' });
    expect(plan).toEqual({ from: '2026-10-09', to: '2026-12-09', streak: 0 });
  });

  it('keeps the streak when the gap is exactly 62 days', () => {
    const plan = planSettle({ ...base, lastActiveDay: '2026-10-08' });
    expect(plan).toEqual({ from: '2026-10-09', to: '2026-12-09', streak: 5 });
  });
});

describe('foldStreak', () => {
  const states = (entries: [string, DayState][]) => new Map<string, DayState>(entries);

  it('adds one for every finished day', () => {
    const s = states([
      ['2026-12-08', 'done'],
      ['2026-12-09', 'done'],
    ]);
    expect(foldStreak(3, '2026-12-08', '2026-12-09', s)).toBe(5);
  });

  it('resets to zero on a day with work left', () => {
    expect(foldStreak(9, '2026-12-09', '2026-12-09', states([['2026-12-09', 'incomplete']]))).toBe(
      0,
    );
  });

  it('leaves the streak alone on a day that asked nothing', () => {
    expect(foldStreak(4, '2026-12-08', '2026-12-09', states([]))).toBe(4);
  });

  it('settles oldest first', () => {
    const resetThenDone = states([
      ['2026-12-08', 'incomplete'],
      ['2026-12-09', 'done'],
    ]);
    expect(foldStreak(7, '2026-12-08', '2026-12-09', resetThenDone)).toBe(1);
    const doneThenReset = states([
      ['2026-12-08', 'done'],
      ['2026-12-09', 'incomplete'],
    ]);
    expect(foldStreak(7, '2026-12-08', '2026-12-09', doneThenReset)).toBe(0);
  });
});

describe('shiftDay', () => {
  it('moves across month and year ends', () => {
    expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftDay('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('runBatches', () => {
  it('runs every item in batches and counts successes and failures', async () => {
    const seen: number[] = [];
    const report = await runBatches([1, 2, 3, 4, 5], 2, Infinity, async (n) => {
      if (n === 3) throw new Error('boom');
      seen.push(n);
    });
    expect(seen).toEqual([1, 2, 4, 5]);
    expect(report).toEqual({ ok: 4, failed: 1, skipped: 0 });
  });

  it('stops starting new batches once the deadline has passed', async () => {
    let now = 0;
    const report = await runBatches(
      [1, 2, 3, 4, 5, 6],
      2,
      10,
      async () => {
        now += 3;
      },
      () => now,
    );
    expect(report).toEqual({ ok: 4, failed: 0, skipped: 2 });
  });

  it('reports each failure through the callback', async () => {
    const errors: unknown[] = [];
    await runBatches(
      ['a'],
      1,
      Infinity,
      async () => {
        throw new Error('x');
      },
      Date.now,
      (item) => errors.push(item),
    );
    expect(errors).toEqual(['a']);
  });
});
