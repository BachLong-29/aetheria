import type { CalendarItem } from '@/types';

import { dayDots, dayLabel, dayLoad, shiftDay, weekDaysOf } from './week-strip';

describe('weekDaysOf', () => {
  it('lists the seven days from the Monday given', () => {
    expect(weekDaysOf('2026-11-30')).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ]);
  });

  it('crosses a year boundary', () => {
    expect(weekDaysOf('2026-12-28').slice(-2)).toEqual(['2027-01-02', '2027-01-03']);
  });
});

describe('shiftDay', () => {
  it('moves a date forward and back by whole days', () => {
    expect(shiftDay('2026-12-03', 7)).toBe('2026-12-10');
    expect(shiftDay('2026-12-03', -7)).toBe('2026-11-26');
  });

  it('keeps the weekday when shifted by a week', () => {
    const weekday = (date: string) => {
      const [y = 0, m = 1, d = 1] = date.split('-').map(Number);
      return new Date(y, m - 1, d).getDay();
    };
    expect(weekday(shiftDay('2026-12-03', 7))).toBe(weekday('2026-12-03'));
  });

  it('crosses a month and a year boundary', () => {
    expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftDay('2027-03-01', -1)).toBe('2027-02-28');
  });
});

function item(over: Partial<CalendarItem>): CalendarItem {
  return {
    id: 'i',
    title: 't',
    date: '2026-12-01',
    startTime: null,
    endTime: null,
    duration: 0,
    status: 'planned',
    sourceType: 'task',
    sourceId: 's',
    icon: '',
    color: '',
    ...over,
  } as CalendarItem;
}

describe('dayDots', () => {
  it('counts the items of that day only', () => {
    const items = [item({ id: 'a' }), item({ id: 'b' }), item({ id: 'c', date: '2026-12-02' })];
    expect(dayDots(items, '2026-12-01')).toEqual({ total: 2, done: 0, extra: 0 });
  });

  it('counts done items', () => {
    const items = [
      item({ id: 'a', status: 'done' }),
      item({ id: 'b' }),
      item({ id: 'c', status: 'done' }),
    ];
    expect(dayDots(items, '2026-12-01')).toEqual({ total: 3, done: 2, extra: 0 });
  });

  it('leaves events out: they cannot be ticked', () => {
    const items = [
      item({ id: 'a', sourceType: 'event' }),
      item({ id: 'b', sourceType: 'event', status: 'done' }),
    ];
    expect(dayDots(items, '2026-12-01')).toEqual({ total: 0, done: 0, extra: 0 });
  });

  const six = (doneCount: number) =>
    Array.from({ length: 6 }, (_, i) =>
      item({ id: `i${i}`, status: i < doneCount ? 'done' : 'planned' }),
    );

  it('caps the dots at four and counts the rest', () => {
    expect(dayDots(six(2), '2026-12-01')).toEqual({ total: 4, done: 2, extra: 2 });
  });

  it('leaves a dot unfilled while a capped day still has work left', () => {
    expect(dayDots(six(5), '2026-12-01')).toEqual({ total: 4, done: 3, extra: 2 });
  });

  it('fills every dot once a capped day is finished', () => {
    expect(dayDots(six(6), '2026-12-01')).toEqual({ total: 4, done: 4, extra: 2 });
  });

  it('is empty for a day with nothing', () => {
    expect(dayDots([], '2026-12-01')).toEqual({ total: 0, done: 0, extra: 0 });
  });
});

describe('dayLoad', () => {
  const shown = { tasks: true, quests: true, habits: true, events: true };

  it('adds the minutes of what sits on the clock that day, against the capacity', () => {
    const items = [
      item({ startTime: '09:00', duration: 90 }),
      item({ startTime: '14:00', duration: 60, sourceType: 'habit', meta: { busy: true } }),
      item({ startTime: '10:00', duration: 45, date: '2026-12-02' }),
    ];
    expect(dayLoad(items, '2026-12-01', 600, shown)).toEqual({
      planned: 150,
      capacity: 600,
      status: 'normal',
      eventMinutes: 0,
    });
  });

  it('ignores untimed items and events that are not busy, like the overload notice', () => {
    const items = [
      item({ startTime: null, duration: 120 }),
      item({ startTime: '09:00', duration: 60, sourceType: 'event', meta: { busy: false } }),
    ];
    expect(dayLoad(items, '2026-12-01', 600, shown).planned).toBe(0);
  });

  it('marks a day tight from 80% and overloaded above 100%', () => {
    const at = (minutes: number) =>
      dayLoad([item({ startTime: '08:00', duration: minutes })], '2026-12-01', 600, shown).status;
    expect(at(480)).toBe('tight');
    expect(at(600)).toBe('tight');
    expect(at(610)).toBe('overloaded');
  });

  it('leaves out what the display menu hides', () => {
    const items = [
      item({ startTime: '09:00', duration: 60, sourceType: 'habit', meta: { busy: true } }),
      item({ startTime: '10:00', duration: 30, sourceType: 'task' }),
    ];
    expect(dayLoad(items, '2026-12-01', 600, { ...shown, habits: false }).planned).toBe(30);
  });

  it('reports how much of the day is events that take time', () => {
    const items = [
      item({ startTime: '11:00', duration: 60, sourceType: 'event', meta: { busy: true } }),
      item({ startTime: '12:00', duration: 30, sourceType: 'event', meta: { busy: false } }),
      item({ startTime: null, duration: 90, sourceType: 'event' }),
      item({ startTime: '14:00', duration: 45, sourceType: 'task' }),
    ];
    const load = dayLoad(items, '2026-12-01', 600, shown);
    expect(load.eventMinutes).toBe(60);
    expect(load.planned).toBe(105);
  });
});

describe('dayLabel', () => {
  it('names the picked day with weekday, month, day and year', () => {
    expect(dayLabel('2026-12-02')).toBe('Wed, Dec 2, 2026');
  });

  it('reads the date as local, so it never lands on the day before', () => {
    expect(dayLabel('2027-01-01')).toBe('Fri, Jan 1, 2027');
  });
});
