import { ProgressAwardModel } from '@/server/models/progress-award.model';
import { UserSettingModel } from '@/server/models/user-setting.model';
import { awardProgress, dayKeyIn } from '@/server/services/progress';
import type { Announcement } from '@/types/announcement';

/** The one announcement there is. A new one takes a new `id`, so its gift can be claimed again. */
export const ANNOUNCEMENT: Omit<Announcement, 'claimed'> = {
  id: 'first-light-2027',
  kind: 'Season news',
  title: 'The Year of First Light',
  until: '2027-01-07',
  gift: { coins: 500, gems: 5 },
  text: '2027 is at the gate. Your streak, your coins and your relics come along, and the dawn has sent a small gift ahead.',
  rows: [
    { icon: 'gift', title: 'New Year gift' },
    { icon: 'relic', title: 'The Perfect Day relic', open: 'relic' },
    { icon: 'moon', title: 'Plan tomorrow tonight', open: 'tomorrow' },
  ],
};

/** The ledger row that says a user has had the gift. */
const claimKey = { kind: 'gift', refId: ANNOUNCEMENT.id, date: 'once' } as const;

export async function getAnnouncement(userId: string): Promise<Announcement> {
  const paid = await ProgressAwardModel.findOne({ userId, ...claimKey });
  return { ...ANNOUNCEMENT, claimed: paid?.day ?? null };
}

export async function claimGift(userId: string): Promise<'paid' | 'claimed' | 'closed'> {
  const setting = await UserSettingModel.findOne({ userId }).select('timezone');
  if (dayKeyIn(setting?.timezone || 'UTC') > ANNOUNCEMENT.until) return 'closed';

  const reward = await awardProgress(userId, { ...claimKey, xp: 0, ...ANNOUNCEMENT.gift });
  return reward ? 'paid' : 'claimed';
}
