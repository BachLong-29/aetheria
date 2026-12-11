import { formatTime, parseTime, withHour, withMinute } from './time-picker';

describe('parseTime', () => {
  it('reads HH:MM', () => {
    expect(parseTime('07:05')).toEqual({ h: 7, m: 5 });
    expect(parseTime('23:59')).toEqual({ h: 23, m: 59 });
  });

  it('rejects anything that is not a time of day', () => {
    for (const bad of ['', '7:5', '24:00', '12:60', 'ab:cd', '07:05:00']) {
      expect(parseTime(bad)).toBeNull();
    }
  });
});

describe('formatTime', () => {
  it('pads to HH:MM', () => {
    expect(formatTime(7, 5)).toBe('07:05');
    expect(formatTime(0, 0)).toBe('00:00');
  });
});

describe('withHour and withMinute', () => {
  it('changes one part and keeps the other', () => {
    expect(withHour('07:30', 9)).toBe('09:30');
    expect(withMinute('07:30', 45)).toBe('07:45');
  });

  it('starts from minute 00 when only the hour is chosen', () => {
    expect(withHour('', 9)).toBe('09:00');
  });

  it('starts from the fallback hour when only the minute is chosen', () => {
    expect(withMinute('', 15, 9)).toBe('09:15');
  });
});
