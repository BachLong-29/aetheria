import { DEFAULT_HABIT_MINUTES, isLateTask } from './late';

type LateInput = Parameters<typeof isLateTask>[0];

function task(over: Partial<LateInput>): LateInput {
  return {
    source: 'task',
    done: false,
    day: 0,
    startTime: '10:00',
    est: 60,
    slotMinutes: 30,
    ...over,
  };
}

const at = (h: number, m: number) => new Date(2026, 11, 14, h, m);

describe('isLateTask', () => {
  it('uses the real slot length, not the card estimate shown to the user', () => {
    const t = task({ est: 120, slotMinutes: 30 });
    expect(isLateTask(t, at(10, 30))).toBe(true);
  });

  it('falls back to the estimate when the card carries no slot length', () => {
    const t = task({ est: 45, slotMinutes: undefined });
    expect(isLateTask(t, at(10, 44))).toBe(false);
    expect(isLateTask(t, at(10, 45))).toBe(true);
  });

  it('is false before the end of the slot and true from the end on', () => {
    expect(isLateTask(task({}), at(10, 29))).toBe(false);
    expect(isLateTask(task({}), at(10, 30))).toBe(true);
    expect(isLateTask(task({}), at(11, 0))).toBe(true);
  });

  it('gives a habit with no estimate 30 minutes', () => {
    const habit = task({ source: 'habit', est: 15, slotMinutes: 0 });
    expect(DEFAULT_HABIT_MINUTES).toBe(30);
    expect(isLateTask(habit, at(10, 29))).toBe(false);
    expect(isLateTask(habit, at(10, 30))).toBe(true);
  });

  it('is late right after the due time of a quest with no estimate', () => {
    const quest = task({ source: 'quest', est: 60, slotMinutes: 0, startTime: '18:00' });
    expect(isLateTask(quest, at(17, 59))).toBe(false);
    expect(isLateTask(quest, at(18, 0))).toBe(true);
  });

  it('is never late for an event, a done item, a cancelled one, or one with no readable hour', () => {
    expect(isLateTask(task({ source: 'event' }), at(23, 0))).toBe(false);
    expect(isLateTask(task({ done: true }), at(23, 0))).toBe(false);
    expect(isLateTask(task({ cancelled: true }), at(23, 0))).toBe(false);
    expect(isLateTask(task({ startTime: undefined }), at(23, 0))).toBe(false);
    expect(isLateTask(task({ startTime: 'soon' }), at(23, 0))).toBe(false);
  });

  it('only applies to today', () => {
    expect(isLateTask(task({ day: 1 }), at(23, 0))).toBe(false);
    expect(isLateTask(task({ day: -1 }), at(23, 0))).toBe(false);
  });

  it('stops at the end of the day when the slot runs past midnight', () => {
    const night = task({ startTime: '23:45', slotMinutes: 60 });
    expect(isLateTask(night, at(23, 58))).toBe(false);
    expect(isLateTask(night, at(23, 59))).toBe(true);
  });
});

describe('isLateTask across midnight', () => {
  // `at` is the 14th; the card below is the next day's.
  const tomorrow = { date: '2026-12-15' };

  it('is not late when the clock still shows the night before', () => {
    expect(isLateTask(task(tomorrow), at(23, 59))).toBe(false);
  });

  it('is not late once its date has passed: that is "missed", not late', () => {
    expect(isLateTask(task({ date: '2026-12-13' }), at(12, 0))).toBe(false);
  });

  it('is late on its own date', () => {
    expect(isLateTask(task({ date: '2026-12-14' }), at(12, 0))).toBe(true);
  });
});
