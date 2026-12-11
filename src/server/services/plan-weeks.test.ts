import { isWeekStartKey, PLANNED_WEEKS_LIMIT } from './plan-weeks';

describe('isWeekStartKey', () => {
  it('accepts a Monday', () => {
    expect(isWeekStartKey('2026-12-07')).toBe(true);
  });

  it('rejects any other weekday', () => {
    expect(isWeekStartKey('2026-12-08')).toBe(false);
    expect(isWeekStartKey('2026-12-13')).toBe(false);
  });

  it('rejects text that is not a real calendar day', () => {
    expect(isWeekStartKey('2026-02-30')).toBe(false);
    expect(isWeekStartKey('2026-12-7')).toBe(false);
    expect(isWeekStartKey('monday')).toBe(false);
    expect(isWeekStartKey('')).toBe(false);
  });

  it('keeps the list to half a year of weeks', () => {
    expect(PLANNED_WEEKS_LIMIT).toBe(26);
  });
});
