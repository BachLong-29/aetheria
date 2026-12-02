import type { CalendarItem } from '@/types/calendar';

import { computeCapacity, detectConflicts } from './schedule-insights';

function item(over: Partial<CalendarItem>): CalendarItem {
  return {
    id: 'i',
    title: 't',
    date: '2026-12-01',
    startTime: '09:00',
    endTime: null,
    duration: 60,
    status: 'planned',
    sourceType: 'task',
    sourceId: 's',
    icon: '',
    color: '',
    ...over,
  } as CalendarItem;
}

describe('habits and capacity', () => {
  it('does not charge a habit that was never marked as taking time', () => {
    const items = [item({ sourceType: 'habit', duration: 30 })];
    expect(computeCapacity(items, ['2026-12-01'], 600)[0]?.plannedMinutes).toBe(0);
  });

  it('does not charge a habit flagged busy:false', () => {
    const items = [item({ sourceType: 'habit', duration: 30, meta: { busy: false } })];
    expect(computeCapacity(items, ['2026-12-01'], 600)[0]?.plannedMinutes).toBe(0);
  });

  it('charges a habit flagged busy:true', () => {
    const items = [item({ sourceType: 'habit', duration: 30, meta: { busy: true } })];
    expect(computeCapacity(items, ['2026-12-01'], 600)[0]?.plannedMinutes).toBe(30);
  });

  it('still charges tasks and events with no flag the way it did', () => {
    const items = [
      item({ sourceType: 'task', duration: 60 }),
      item({ sourceType: 'event', duration: 30, startTime: '11:00' }),
      item({ sourceType: 'event', duration: 45, startTime: '12:00', meta: { busy: false } }),
    ];
    expect(computeCapacity(items, ['2026-12-01'], 600)[0]?.plannedMinutes).toBe(90);
  });
});

describe('habits and conflicts', () => {
  it('lets a habit that takes no time overlap a task without a conflict', () => {
    const items = [
      item({ id: 'a', sourceType: 'task', startTime: '14:00', endTime: '15:00' }),
      item({ id: 'b', sourceType: 'habit', startTime: '14:00', endTime: '14:30', duration: 30 }),
    ];
    expect(detectConflicts(items, 15)).toHaveLength(0);
  });

  it('reports the overlap once the habit takes time', () => {
    const items = [
      item({ id: 'a', sourceType: 'task', startTime: '14:00', endTime: '15:00' }),
      item({
        id: 'b',
        sourceType: 'habit',
        startTime: '14:00',
        endTime: '14:30',
        duration: 30,
        meta: { busy: true },
      }),
    ];
    expect(detectConflicts(items, 15).length).toBeGreaterThan(0);
  });
});
