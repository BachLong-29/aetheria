import { monthsAgoKey } from './old-tasks';

describe('monthsAgoKey', () => {
  it('goes back whole calendar months', () => {
    expect(monthsAgoKey(new Date(2026, 11, 7), 3)).toBe('2026-09-07');
  });

  it('crosses the year boundary', () => {
    expect(monthsAgoKey(new Date(2026, 1, 15), 3)).toBe('2025-11-15');
  });

  it('clamps to the last day of a shorter month', () => {
    // 31 May − 3 months: February has no 31st, so the cutoff is its last day.
    expect(monthsAgoKey(new Date(2026, 4, 31), 3)).toBe('2026-02-28');
    expect(monthsAgoKey(new Date(2028, 4, 31), 3)).toBe('2028-02-29');
  });
});
