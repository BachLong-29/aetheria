import type { CalendarItem } from '@/types';

import { isMultiDayTask, tickKey, withTicks } from './item-ticks';

const habit = (startTime: string, date = '2026-12-27'): CalendarItem => ({
  id: `habit:h1:${date}`,
  title: 'Drink water',
  date,
  startTime,
  endTime: startTime,
  duration: 0,
  status: 'planned',
  sourceType: 'habit',
  sourceId: 'h1',
  icon: '💧',
  color: 'cyan',
});

describe('withTicks', () => {
  it('ticks every time of a habit on that day, and no other day', () => {
    const items = [habit('08:00'), habit('20:00'), habit('08:00', '2026-12-28')];
    const result = withTicks(items, { [tickKey(habit('08:00'))]: true });
    expect(result.map((i) => i.status)).toEqual(['done', 'done', 'planned']);
  });

  it('reopens, and leaves what already agrees untouched', () => {
    const done: CalendarItem = { ...habit('08:00'), status: 'done' };
    expect(withTicks([done], { [tickKey(done)]: false })[0]?.status).toBe('planned');
    expect(withTicks([done], { [tickKey(done)]: true })[0]).toBe(done);
    const items = [done];
    expect(withTicks(items, {})).toBe(items);
  });
});

describe('isMultiDayTask', () => {
  it('compares days, not the time in them', () => {
    const startDate = '2026-12-27T00:00:00.000Z';
    expect(isMultiDayTask({ startDate, endDate: '2026-12-27T17:00:00.000Z' })).toBe(false);
    expect(isMultiDayTask({ startDate, endDate: '2026-12-28T00:00:00.000Z' })).toBe(true);
    expect(isMultiDayTask({ startDate })).toBe(false);
  });
});
