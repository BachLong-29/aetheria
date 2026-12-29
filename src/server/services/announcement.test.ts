import { ProgressAwardModel } from '@/server/models/progress-award.model';
import { UserSettingModel } from '@/server/models/user-setting.model';

import { ANNOUNCEMENT, claimGift, getAnnouncement } from './announcement';
import { awardProgress, dayKeyIn } from './progress';

jest.mock('./progress', () => ({ awardProgress: jest.fn(), dayKeyIn: jest.fn() }));
jest.mock('../models/progress-award.model', () => ({
  ProgressAwardModel: { findOne: jest.fn() },
}));
jest.mock('../models/user-setting.model', () => ({
  UserSettingModel: { findOne: jest.fn() },
}));

beforeEach(() => {
  jest.clearAllMocks();
  jest
    .mocked(UserSettingModel.findOne)
    .mockReturnValue({ select: () => Promise.resolve({ timezone: 'Asia/Ho_Chi_Minh' }) } as never);
  jest.mocked(dayKeyIn).mockReturnValue('2026-12-29');
  jest.mocked(ProgressAwardModel.findOne).mockResolvedValue(null);
});

describe('getAnnouncement', () => {
  it('says when the gift was claimed', async () => {
    jest.mocked(ProgressAwardModel.findOne).mockResolvedValue({ day: '2026-12-28' } as never);

    await expect(getAnnouncement('u1')).resolves.toMatchObject({
      id: ANNOUNCEMENT.id,
      claimed: '2026-12-28',
    });
  });

  it('is unclaimed without a ledger row', async () => {
    await expect(getAnnouncement('u1')).resolves.toMatchObject({ claimed: null });
  });
});

describe('claimGift', () => {
  it('pays the gift once ever', async () => {
    jest.mocked(awardProgress).mockResolvedValue({ coins: 500, gems: 5 } as never);

    await expect(claimGift('u1')).resolves.toBe('paid');
    expect(awardProgress).toHaveBeenCalledWith('u1', {
      kind: 'gift',
      refId: ANNOUNCEMENT.id,
      date: 'once',
      xp: 0,
      coins: 500,
      gems: 5,
    });
  });

  it('refuses a second claim', async () => {
    jest.mocked(awardProgress).mockResolvedValue(null);

    await expect(claimGift('u1')).resolves.toBe('claimed');
  });

  it('can be claimed on the last day but not after it', async () => {
    jest.mocked(awardProgress).mockResolvedValue({} as never);
    jest.mocked(dayKeyIn).mockReturnValue(ANNOUNCEMENT.until);
    await expect(claimGift('u1')).resolves.toBe('paid');

    jest.mocked(awardProgress).mockClear();
    jest.mocked(dayKeyIn).mockReturnValue('2027-01-08');

    await expect(claimGift('u1')).resolves.toBe('closed');
    expect(awardProgress).not.toHaveBeenCalled();
  });
});
