import { systemPrompt, weekdayOf } from './prompt';

describe('weekdayOf', () => {
  it('names the weekday of a calendar date', () => {
    expect(weekdayOf('2026-12-01')).toBe('Tuesday');
    expect(weekdayOf('2026-11-30')).toBe('Monday');
    expect(weekdayOf('2026-12-06')).toBe('Sunday');
  });

  it('does not depend on the machine time zone at month and year edges', () => {
    expect(weekdayOf('2027-01-01')).toBe('Friday');
    expect(weekdayOf('2026-03-01')).toBe('Sunday');
  });
});

describe('systemPrompt', () => {
  const prompt = systemPrompt('2026-12-01', 'Asia/Ho_Chi_Minh');

  it('tells the model what weekday today is, so it does not have to work it out', () => {
    expect(prompt).toContain('Today is Tuesday 2026-12-01');
    expect(prompt).toContain('Asia/Ho_Chi_Minh');
  });

  it('says a habit cannot be skipped for one day and lists what can be done instead', () => {
    expect(prompt).toMatch(/habit cannot be skipped for a single day/i);
    expect(prompt).toContain('update_habit');
    expect(prompt).toContain('set_habit_active');
  });

  it('still points events at cancel_occurrence for a single day', () => {
    expect(prompt).toContain('cancel_occurrence');
  });
});
