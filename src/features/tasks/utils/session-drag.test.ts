import { datesAfterSessionDrag, singleSessionTaskIds } from './session-drag';

const range = { startDate: '2027-01-10', endDate: '2027-01-15' };

describe('singleSessionTaskIds', () => {
  const block = (sourceId: string, duration = 60) => ({ sourceId, duration });

  it('keeps only tasks with exactly one session', () => {
    const ids = singleSessionTaskIds([block('a'), block('b'), block('b')]);
    expect([...ids]).toEqual(['a']);
  });

  it('ignores zero-length sessions, which the grid does not show', () => {
    expect([...singleSessionTaskIds([block('a'), block('a', 0)])]).toEqual(['a']);
  });
});

describe('datesAfterSessionDrag', () => {
  it('leaves a task without an end date open-ended', () => {
    expect(datesAfterSessionDrag({ startDate: '2027-01-10' }, '2027-01-12')).toEqual({
      startDate: '2027-01-12',
    });
  });

  it('moves both ends of a one-day task, also backwards', () => {
    const oneDay = { startDate: '2027-01-10', endDate: '2027-01-10' };
    expect(datesAfterSessionDrag(oneDay, '2027-01-08')).toEqual({
      startDate: '2027-01-08',
      endDate: '2027-01-08',
    });
  });

  it.each(['2027-01-08', '2027-01-12', '2027-01-15'])(
    'keeps the deadline when dropped on %s',
    (day) => {
      expect(datesAfterSessionDrag(range, day)).toEqual({ startDate: day, endDate: '2027-01-15' });
    },
  );

  it('stretches the deadline when dropped after it', () => {
    expect(datesAfterSessionDrag(range, '2027-01-18')).toEqual({
      startDate: '2027-01-18',
      endDate: '2027-01-18',
    });
  });
});
