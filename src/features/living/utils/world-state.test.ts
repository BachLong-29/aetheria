import type { CalendarItem, ProjectDTO } from '@/types';

import { largeAvatar, toWorldArt, toWorldDays, toWorldProjects } from './world-state';

const item = (patch: Partial<CalendarItem>): CalendarItem => ({
  id: 'block:1',
  title: 'Clean room',
  date: '2026-12-27',
  startTime: '17:30',
  endTime: '18:30',
  duration: 60,
  status: 'planned',
  sourceType: 'task',
  sourceId: '1',
  icon: '🧹',
  color: 'gold',
  ...patch,
});

describe('toWorldArt', () => {
  it('keeps an emoji as it is, joiners included', () => {
    expect(toWorldArt('🧹')).toEqual({ text: '🧹' });
    expect(toWorldArt('👩‍💻')).toEqual({ text: '👩‍💻' });
  });

  it('paints bundled artwork in its own colour', () => {
    expect(toWorldArt('fire')).toEqual({
      src: '/icons/GiSmallFire.svg',
      mask: true,
      color: '#d9731a',
    });
  });

  it('never paints over an uploaded picture or a png', () => {
    expect(toWorldArt('https://res.cloudinary.com/x/a.svg')).toMatchObject({ mask: false });
    expect(toWorldArt('notebook')).toMatchObject({ mask: false });
  });

  it('draws the neutral glyph for nothing and for an unknown name', () => {
    expect(toWorldArt('')).toEqual({ text: '◆' });
    expect(toWorldArt('nosuchicon')).toEqual({ text: '◆' });
  });
});

describe('largeAvatar', () => {
  it('asks Google for a large picture and leaves other hosts alone', () => {
    expect(largeAvatar('https://lh3.googleusercontent.com/a/abc=s96-c')).toBe(
      'https://lh3.googleusercontent.com/a/abc=s800-c',
    );
    expect(largeAvatar('https://res.cloudinary.com/x/a.jpg')).toBe(
      'https://res.cloudinary.com/x/a.jpg',
    );
    expect(largeAvatar(undefined)).toBeNull();
  });
});

describe('toWorldDays', () => {
  it('groups by day, keeps empty days and leaves out what has no time or is out of range', () => {
    const days = toWorldDays(
      [
        item({ status: 'done' }),
        item({ id: 'event:2', sourceType: 'event', color: 'rose' }),
        item({ id: 'task:3', startTime: null }),
        item({ id: 'block:4', date: '2027-01-30' }),
      ],
      ['2026-12-27', '2026-12-28'],
    );
    expect(days['2026-12-27']).toMatchObject([
      { kind: 'quest', done: true, time: '17:30', mins: 60 },
      { kind: 'event', done: false, tone: 'rose' },
    ]);
    expect(days['2026-12-28']).toEqual([]);
    expect(Object.keys(days)).toHaveLength(2);
  });
  it('gives each time of a habit its own id', () => {
    const habit = { id: 'habit:1:2026-12-27', sourceType: 'habit' as const };
    const days = toWorldDays(
      [item({ ...habit, startTime: '06:00' }), item({ ...habit, startTime: '19:00' })],
      ['2026-12-27'],
    );
    expect(new Set(days['2026-12-27']?.map((q) => q.id)).size).toBe(2);
  });
});

describe('toWorldProjects', () => {
  it('leaves archived projects out and puts finished ones last', () => {
    const project = (id: string, status: ProjectDTO['status']) =>
      ({ id, name: id, status, color: 'gold', doneTasks: 0, totalTasks: 2 }) as ProjectDTO;
    const projects = [
      project('old', 'archived'),
      project('finished', 'completed'),
      project('now', 'active'),
    ];
    expect(toWorldProjects(projects).map((p) => p.id)).toEqual(['now', 'finished']);
  });

  it('sends the icon chosen for the project', () => {
    const project = {
      id: 'p',
      name: 'Piano',
      status: 'active',
      color: 'cyan',
      icon: '🎹',
    } as ProjectDTO;
    expect(toWorldProjects([project])[0]?.art).toEqual({ text: '🎹' });
  });
});
