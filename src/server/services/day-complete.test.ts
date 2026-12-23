import { UserProfileModel } from '@/server/models/user-profile.model';
import { UserSettingModel } from '@/server/models/user-setting.model';
import { checkDayComplete, completedTotal } from '@/server/services/day-complete';
import { dayKeyIn } from '@/server/services/progress';
import { buildCalendar } from '@/server/services/schedule-engine';
import type { CalendarItem } from '@/types/calendar';

jest.mock('./schedule-engine', () => ({ buildCalendar: jest.fn() }));
jest.mock('./progress', () => ({ dayKeyIn: jest.fn(() => '2026-12-23') }));
jest.mock('../models/user-profile.model', () => ({
  UserProfileModel: { updateOne: jest.fn() },
}));
jest.mock('../models/user-setting.model', () => ({
  UserSettingModel: { findOne: jest.fn() },
}));

const item = (sourceId: string, over: Partial<CalendarItem> = {}) =>
  ({ sourceId, sourceType: 'habit', startTime: '09:00', status: 'done', ...over }) as CalendarItem;
const planned = (id: string) => item(id, { status: 'planned' });

describe('completedTotal', () => {
  it('counts when everything owed is done, events aside', () => {
    const event = item('e', { sourceType: 'event', status: 'planned' });
    expect(completedTotal([item('a'), item('b'), event], 'a')).toBe(2);
  });
  it('ignores a task with no session', () => {
    const untimed = item('x', { sourceType: 'task', startTime: null, status: 'planned' });
    expect(completedTotal([item('a'), untimed], 'a')).toBe(1);
  });
  it('is null with work left, an item not on the day, or an empty day', () => {
    expect(completedTotal([item('a'), planned('b')], 'a')).toBeNull();
    expect(completedTotal([item('a')], 'zzz')).toBeNull();
    expect(completedTotal([], 'a')).toBeNull();
  });
});

describe('checkDayComplete', () => {
  const calendar = jest.mocked(buildCalendar);
  const update = jest.mocked(UserProfileModel.updateOne);

  beforeEach(() => {
    jest.resetAllMocks();
    jest.mocked(dayKeyIn).mockReturnValue('2026-12-23');
    jest.mocked(UserSettingModel.findOne).mockReturnValue({ select: async () => null } as never);
    calendar.mockResolvedValue([item('a'), item('b')]);
    update.mockResolvedValue({ modifiedCount: 1 } as never);
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('claims the day and reports it', async () => {
    await expect(checkDayComplete('u', 'a')).resolves.toEqual({ date: '2026-12-23', total: 2 });
    expect(update).toHaveBeenCalledWith(
      { userId: 'u', dayCelebrated: { $ne: '2026-12-23' } },
      { $set: { dayCelebrated: '2026-12-23' } },
    );
  });
  it('says nothing for another day', async () => {
    await expect(checkDayComplete('u', 'a', '2026-12-22')).resolves.toBeNull();
    expect(update).not.toHaveBeenCalled();
  });
  it('says nothing when the day was already celebrated', async () => {
    update.mockResolvedValue({ modifiedCount: 0 } as never);
    await expect(checkDayComplete('u', 'a')).resolves.toBeNull();
  });
  it('never fails the tick', async () => {
    calendar.mockRejectedValue(new Error('db'));
    await expect(checkDayComplete('u', 'a')).resolves.toBeNull();
  });
});
