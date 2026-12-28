import { rankMeets } from '@/constants/reward-rank';
import type { Reward, RewardRarity } from '@/types';

import { toEmblem, type Emblem } from './emblems';
import { toWorldArt, type WorldArt } from './world-art';

export type WorldLock = 'soldOut' | 'unpriced' | 'level' | 'rank' | 'funds';

export interface WorldReward {
  id: string;
  name: string;
  desc: string;
  rarity: RewardRarity;
  coins: number;
  gems: number;
  /** null: unlimited. */
  stock: number | null;
  minLevel: number | null;
  minRank: string | null;
  /** Why it cannot be redeemed now; the server judges it again. */
  lock: WorldLock | null;
  icon: Emblem | null;
  art: WorldArt;
}

interface Hero {
  level: number;
  rank: string;
  coins: number;
  gems: number;
}

/** The order of `POST /rewards/:id/redeem`, so the reason shown is the one the server would give. */
function lockOf(reward: Reward, hero: Hero): WorldLock | null {
  const coins = reward.coinCost ?? 0;
  const gems = reward.gemCost ?? 0;
  const { minLevel, minRank } = reward.unlockCondition ?? {};
  if (reward.status === 'sold_out' || reward.stock === 0) return 'soldOut';
  if (coins === 0 && gems === 0) return 'unpriced';
  if (minLevel && hero.level < minLevel) return 'level';
  if (minRank && !rankMeets(hero.rank, minRank)) return 'rank';
  return hero.coins < coins || hero.gems < gems ? 'funds' : null;
}

/** The shelf of the Market: what can be redeemed first, then the cheapest. */
export function toWorldShop(rewards: readonly Reward[], hero: Hero): WorldReward[] {
  return rewards
    .filter((r) => r.active && r.status !== 'inactive')
    .map((r) => ({
      id: r.id,
      name: r.name,
      desc: r.description ?? '',
      rarity: r.rarity,
      coins: r.coinCost ?? 0,
      gems: r.gemCost ?? 0,
      stock: r.stock ?? null,
      minLevel: r.unlockCondition?.minLevel ?? null,
      minRank: r.unlockCondition?.minRank ?? null,
      lock: lockOf(r, hero),
      icon: toEmblem(r.icon),
      art: toWorldArt(r.icon),
    }))
    .sort(
      (a, b) =>
        Number(Boolean(a.lock)) - Number(Boolean(b.lock)) ||
        a.coins - b.coins ||
        a.gems - b.gems ||
        a.name.localeCompare(b.name),
    );
}
