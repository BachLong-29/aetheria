import { isInWeek, pickDay } from './week-window';

describe('isInWeek', () => {
  const weekStart = '2026-12-07'; // Monday

  it('counts the Monday and the Sunday', () => {
    expect(isInWeek('2026-12-07', weekStart)).toBe(true);
    expect(isInWeek('2026-12-13', weekStart)).toBe(true);
  });

  it('excludes the day before and the next Monday', () => {
    expect(isInWeek('2026-12-06', weekStart)).toBe(false);
    expect(isInWeek('2026-12-14', weekStart)).toBe(false);
  });

  it('works across a month end', () => {
    expect(isInWeek('2026-12-06', '2026-11-30')).toBe(true);
    expect(isInWeek('2026-12-07', '2026-11-30')).toBe(false);
  });

  it('is false for a malformed date', () => {
    expect(isInWeek('x', weekStart)).toBe(false);
    expect(isInWeek('', weekStart)).toBe(false);
  });
});

describe('pickDay', () => {
  const items = [
    { id: 'a', date: '2026-12-09' },
    { id: 'b', date: '2026-12-10' },
    { id: 'c', date: '2026-12-09' },
  ];

  it('keeps only that day, in order', () => {
    expect(pickDay(items, '2026-12-09', (i) => i.date).map((i) => i.id)).toEqual(['a', 'c']);
  });

  it('returns an empty list when nothing matches or the input is empty', () => {
    expect(pickDay(items, '2026-12-11', (i) => i.date)).toEqual([]);
    expect(pickDay([], '2026-12-09', (i: { date: string }) => i.date)).toEqual([]);
  });
});
