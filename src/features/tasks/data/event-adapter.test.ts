import type { EventOccurrence } from '@/types';

import { eventToUITask } from './adapters';

function occ(over: Partial<EventOccurrence> = {}): EventOccurrence {
  return {
    id: 'event:e1:2026-12-01',
    eventId: 'e1',
    title: 'Raw',
    tagId: 't',
    color: 'rose',
    icon: 'https://x/raw.png',
    date: '2026-12-01',
    startTime: '11:00',
    duration: 60,
    allDay: false,
    busy: true,
    isOverride: false,
    recurring: true,
    ...over,
  };
}

describe('eventToUITask', () => {
  it('lands in the slot of its start time, with its length and colour', () => {
    const task = eventToUITask(occ());
    expect(task).toMatchObject({
      id: 'event:e1:2026-12-01',
      source: 'event',
      sourceId: 'e1',
      slot: 'deep',
      startTime: '11:00',
      est: 60,
      color: 'rose',
      icon: 'https://x/raw.png',
      recurring: true,
      done: false,
    });
  });

  it('puts evening events in the evening slot', () => {
    expect(eventToUITask(occ({ startTime: '21:00' })).slot).toBe('evening');
  });

  it('keeps an all-day event untimed', () => {
    const task = eventToUITask(occ({ allDay: true, startTime: null, duration: 0 }));
    expect(task.startTime).toBeUndefined();
    expect(task.est).toBe(0);
  });
});
