import type { UITask } from '../../data/mock';
import { remainingFraction, remainingMinutes, resolveActive } from './active-block';

/** 7 Dec 2026 at the given clock time. */
const at = (h: number, m = 0, s = 0) => new Date(2026, 11, 7, h, m, s);

let seq = 0;
function mk(partial: Partial<UITask>): UITask {
  seq += 1;
  return {
    id: `t${seq}`,
    title: `Item ${seq}`,
    day: 0,
    done: false,
    source: 'task',
    priority: 'medium',
    est: 60,
    slot: 'deep',
    ...partial,
  } as UITask;
}

describe('resolveActive', () => {
  it('returns null for no tasks, done tasks, other days and events', () => {
    expect(resolveActive([], at(11))).toBeNull();
    expect(resolveActive([mk({ startTime: '11:00', done: true })], at(11, 30))).toBeNull();
    expect(resolveActive([mk({ startTime: '11:00', day: 1 })], at(11, 30))).toBeNull();
    // An event inside its window, and the only candidate, is still never active.
    expect(resolveActive([mk({ source: 'event', startTime: '11:00' })], at(11, 30))).toBeNull();
  });

  it('a timed item is active from its start (inclusive) to its end (exclusive)', () => {
    const t = mk({ startTime: '11:00', est: 60 });
    expect(resolveActive([t], at(10, 59, 59))).toBeNull();
    expect(resolveActive([t], at(11, 0, 0))?.task).toBe(t);
    expect(resolveActive([t], at(11, 59, 59))?.task).toBe(t);
    expect(resolveActive([t], at(12, 0, 0))).toBeNull();
  });

  it('an estimate of 0 or less falls back to 60 minutes', () => {
    const t = mk({ startTime: '11:00', est: 0 });
    const hit = resolveActive([t], at(11, 30));
    expect(hit?.window.endMs).toBe(at(12).getTime());
    expect(hit?.slotOnly).toBe(false);
  });

  it('task beats quest beats habit when all are running', () => {
    const habit = mk({ source: 'habit', startTime: '11:00' });
    const quest = mk({ source: 'quest', startTime: '11:00' });
    const task = mk({ source: 'task', startTime: '11:00' });
    expect(resolveActive([habit, quest, task], at(11, 10))?.task).toBe(task);
    expect(resolveActive([habit, quest], at(11, 10))?.task).toBe(quest);
  });

  it('the same kind is ordered by priority', () => {
    const low = mk({ startTime: '11:00', priority: 'low' });
    const critical = mk({ startTime: '11:00', priority: 'critical' });
    expect(resolveActive([low, critical], at(11, 10))?.task).toBe(critical);
  });

  it('a timed item beats a slot-only item', () => {
    const slotOnly = mk({ priority: 'critical', slot: 'deep' });
    const timed = mk({ startTime: '11:00', priority: 'low' });
    expect(resolveActive([slotOnly, timed], at(11, 10))?.task).toBe(timed);
  });

  it('a slot-only item gets the whole slot as its window', () => {
    const t = mk({ slot: 'deep' });
    const hit = resolveActive([t], at(11, 23));
    expect(hit?.task).toBe(t);
    expect(hit?.slotOnly).toBe(true);
    expect(hit?.window).toEqual({ startMs: at(10).getTime(), endMs: at(13).getTime() });
  });

  it('a slot-only item belongs to its own slot only', () => {
    expect(resolveActive([mk({ slot: 'evening' })], at(11, 23))).toBeNull();
  });

  it('there is no slot before 06:00 or from 22:00', () => {
    const t = mk({ slot: 'evening' });
    expect(resolveActive([t], at(5, 59))).toBeNull();
    expect(resolveActive([t], at(22, 0))).toBeNull();
    expect(resolveActive([t], at(21, 59))?.task).toBe(t);
  });

  it('skips a done item and picks the next running one', () => {
    const done = mk({ startTime: '11:00', done: true, priority: 'critical' });
    const next = mk({ startTime: '11:00', priority: 'low' });
    expect(resolveActive([done, next], at(11, 10))?.task).toBe(next);
  });
});

describe('resolveActive with bad data', () => {
  it('clamps an absurd or non-finite estimate to one day so the ring stays finite', () => {
    const huge = resolveActive([mk({ startTime: '11:00', est: 1e9 })], at(11, 30));
    expect(huge?.window.endMs).toBe(at(11).getTime() + 24 * 60 * 60_000);
    const inf = resolveActive([mk({ startTime: '11:00', est: Infinity })], at(11, 30));
    expect(Number.isFinite(inf?.window.endMs)).toBe(true);
    expect(inf).not.toBeNull();
    expect(
      Number.isFinite(
        remainingFraction(inf?.window ?? { startMs: 0, endMs: 0 }, at(11, 30).getTime()),
      ),
    ).toBe(true);
  });

  it('treats a malformed start time as untimed, so the slot stands in for it', () => {
    for (const startTime of ['abc', 'ab:cd', '25:00', '11:75']) {
      const t = mk({ startTime, slot: 'deep' });
      const hit = resolveActive([t], at(11, 23));
      expect(hit?.task).toBe(t);
      expect(hit?.slotOnly).toBe(true);
    }
  });

  it('still accepts H:M without padding', () => {
    const t = mk({ startTime: '9:5' });
    expect(resolveActive([t], at(9, 30))?.task).toBe(t);
  });
});

describe('remaining time', () => {
  const window = { startMs: at(11).getTime(), endMs: at(12).getTime() };

  it('remainingFraction is 1 at the start, 0.5 in the middle, 0 at the end and clamps', () => {
    expect(remainingFraction(window, at(11).getTime())).toBe(1);
    expect(remainingFraction(window, at(11, 30).getTime())).toBe(0.5);
    expect(remainingFraction(window, at(12).getTime())).toBe(0);
    expect(remainingFraction(window, at(10).getTime())).toBe(1);
    expect(remainingFraction(window, at(13).getTime())).toBe(0);
  });

  it('remainingMinutes rounds up and never goes below 0', () => {
    expect(remainingMinutes(window, at(11, 22, 50).getTime())).toBe(38);
    expect(remainingMinutes(window, at(12).getTime())).toBe(0);
    expect(remainingMinutes(window, at(13).getTime())).toBe(0);
  });
});
