import { addDaysKey, isRangeEmpty, matchPreset, presetRange, withFrom, withTo } from './date-range';

// Mon 7 Dec 2026
const today = new Date(2026, 11, 7);

describe('addDaysKey', () => {
  it('moves across month and year ends', () => {
    expect(addDaysKey('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysKey('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('presetRange', () => {
  it('this week runs Monday to Sunday', () => {
    expect(presetRange('thisWeek', today)).toEqual({ from: '2026-12-07', to: '2026-12-13' });
    // Sunday 13 Dec still belongs to the week that began on the 7th
    expect(presetRange('thisWeek', new Date(2026, 11, 13))).toEqual({
      from: '2026-12-07',
      to: '2026-12-13',
    });
  });

  it('this month runs first to last day, leap February included', () => {
    expect(presetRange('thisMonth', today)).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    expect(presetRange('thisMonth', new Date(2028, 1, 10))).toEqual({
      from: '2028-02-01',
      to: '2028-02-29',
    });
  });

  it('older than 3 months ends the day before the 3-month mark and has no start', () => {
    expect(presetRange('older', today)).toEqual({ from: null, to: '2026-09-06' });
  });
});

describe('matchPreset', () => {
  it('recognises a preset range and nothing else', () => {
    expect(matchPreset(presetRange('thisMonth', today), today)).toBe('thisMonth');
    expect(matchPreset(presetRange('older', today), today)).toBe('older');
    expect(matchPreset({ from: '2026-12-02', to: '2026-12-03' }, today)).toBeNull();
    expect(matchPreset({ from: null, to: null }, today)).toBeNull();
  });
});

describe('range edits', () => {
  it('withFrom pulls the end forward when it would sit before the start', () => {
    expect(withFrom({ from: null, to: '2026-12-05' }, '2026-12-10')).toEqual({
      from: '2026-12-10',
      to: '2026-12-10',
    });
    expect(withFrom({ from: null, to: '2026-12-20' }, '2026-12-10')).toEqual({
      from: '2026-12-10',
      to: '2026-12-20',
    });
  });

  it('withTo pulls the start back when it would sit after the end', () => {
    expect(withTo({ from: '2026-12-10', to: null }, '2026-12-05')).toEqual({
      from: '2026-12-05',
      to: '2026-12-05',
    });
  });

  it('null clears one side', () => {
    expect(withFrom({ from: '2026-12-01', to: '2026-12-09' }, null)).toEqual({
      from: null,
      to: '2026-12-09',
    });
  });

  it('isRangeEmpty is true only with neither side set', () => {
    expect(isRangeEmpty({ from: null, to: null })).toBe(true);
    expect(isRangeEmpty({ from: null, to: '2026-12-01' })).toBe(false);
  });
});
