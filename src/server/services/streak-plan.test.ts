import {
  GRACE_HOUR,
  pendingDay,
  canSettle,
  planWarn,
  runBatches,
  settleDay,
  shiftDay,
  stateOf,
} from './streak-plan';

describe('pendingDay', () => {
  const base = { today: '2026-12-10', createdDay: '2026-01-01' };

  it('is yesterday when the day before it was the last one settled', () => {
    expect(pendingDay({ ...base, lastActiveDay: '2026-12-08' })).toEqual({
      day: '2026-12-09',
      gap: false,
    });
  });

  it('has nothing pending when yesterday is already settled', () => {
    expect(pendingDay({ ...base, lastActiveDay: '2026-12-09' })).toBeNull();
  });

  it('has nothing pending when the last settled day is today (counted by the old rule)', () => {
    expect(pendingDay({ ...base, lastActiveDay: '2026-12-10' })).toBeNull();
  });

  it('flags a gap when days before yesterday were never settled, and still only names yesterday', () => {
    expect(pendingDay({ ...base, lastActiveDay: '2026-12-01' })).toEqual({
      day: '2026-12-09',
      gap: true,
    });
  });

  it('settles a profile created yesterday without a gap', () => {
    expect(pendingDay({ ...base, createdDay: '2026-12-09', lastActiveDay: undefined })).toEqual({
      day: '2026-12-09',
      gap: false,
    });
  });

  it('has nothing pending for a profile created today', () => {
    expect(pendingDay({ ...base, createdDay: '2026-12-10', lastActiveDay: undefined })).toBeNull();
  });

  it('flags a gap for a never-settled profile created long ago', () => {
    expect(pendingDay({ ...base, lastActiveDay: undefined })).toEqual({
      day: '2026-12-09',
      gap: true,
    });
  });
});

describe('canSettle', () => {
  it('waits before the grace hour while work is left', () => {
    expect(canSettle({ hour: GRACE_HOUR - 1, state: 'incomplete' })).toBe(false);
  });

  it('waits before the grace hour when nothing was planned', () => {
    expect(canSettle({ hour: 0, state: 'none' })).toBe(false);
  });

  it('settles a finished day at once, before the grace hour', () => {
    expect(canSettle({ hour: 0, state: 'done' })).toBe(true);
  });

  it('settles any state once the grace hour is reached', () => {
    expect(canSettle({ hour: GRACE_HOUR, state: 'incomplete' })).toBe(true);
    expect(canSettle({ hour: GRACE_HOUR, state: 'none' })).toBe(true);
  });
});

describe('stateOf', () => {
  it('is none for a day that asked nothing', () => {
    expect(stateOf(0, 0)).toBe('none');
  });
  it('is done when nothing is left', () => {
    expect(stateOf(3, 0)).toBe('done');
  });
  it('is incomplete while anything is left', () => {
    expect(stateOf(3, 1)).toBe('incomplete');
  });
});

describe('settleDay', () => {
  it('adds one for a finished day', () => {
    expect(settleDay({ streak: 3, shields: 1, gap: false, state: 'done' })).toEqual({
      streak: 4,
      shields: 1,
      shieldUsed: false,
    });
  });

  it('resets on a day with work left when there is no shield', () => {
    expect(settleDay({ streak: 9, shields: 0, gap: false, state: 'incomplete' })).toEqual({
      streak: 0,
      shields: 0,
      shieldUsed: false,
    });
  });

  it('spends one shield and keeps the streak, without adding, on a missed day', () => {
    expect(settleDay({ streak: 9, shields: 2, gap: false, state: 'incomplete' })).toEqual({
      streak: 9,
      shields: 1,
      shieldUsed: true,
    });
  });

  it('treats a day that asked nothing as missed', () => {
    expect(settleDay({ streak: 5, shields: 0, gap: false, state: 'none' }).streak).toBe(0);
    expect(settleDay({ streak: 5, shields: 1, gap: false, state: 'none' })).toEqual({
      streak: 5,
      shields: 0,
      shieldUsed: true,
    });
  });

  it('does not waste a shield when there is no streak to protect', () => {
    expect(settleDay({ streak: 0, shields: 2, gap: false, state: 'incomplete' })).toEqual({
      streak: 0,
      shields: 2,
      shieldUsed: false,
    });
  });

  it('starts over from zero after a gap, so a finished day makes it one', () => {
    expect(settleDay({ streak: 8, shields: 1, gap: true, state: 'done' })).toEqual({
      streak: 1,
      shields: 1,
      shieldUsed: false,
    });
  });

  it('resets after a gap and never spends a shield on a missed day', () => {
    expect(settleDay({ streak: 8, shields: 1, gap: true, state: 'incomplete' })).toEqual({
      streak: 0,
      shields: 1,
      shieldUsed: false,
    });
  });
});

describe('planWarn', () => {
  const base = {
    today: '2026-12-10',
    createdDay: '2026-01-01',
    lastActiveDay: '2026-12-08',
    hour: 1,
    streak: 3,
    shields: 0,
    warnDay: undefined as string | undefined,
  };

  it('names yesterday while the grace window is open and it is unsettled', () => {
    expect(planWarn(base)).toBe('2026-12-09');
  });

  it('is silent once the window has closed', () => {
    expect(planWarn({ ...base, hour: GRACE_HOUR })).toBeNull();
  });

  it('checks a day only once', () => {
    expect(planWarn({ ...base, warnDay: '2026-12-09' })).toBeNull();
  });

  it('is silent when there is a gap, because the streak is lost already', () => {
    expect(planWarn({ ...base, lastActiveDay: '2026-12-01' })).toBeNull();
  });

  it('is silent when there is nothing to lose', () => {
    expect(planWarn({ ...base, streak: 0, shields: 0 })).toBeNull();
  });

  it('warns a user with no streak but a shield', () => {
    expect(planWarn({ ...base, streak: 0, shields: 1 })).toBe('2026-12-09');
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
