import type { Redemption } from '@/types';

/** What a redemption cost, e.g. "🪙 120 · 💠 5"; a reward with no price (it can't be bought) is "". */
export function redemptionCost(r: Pick<Redemption, 'coinCost' | 'gemCost'>): string {
  const parts: string[] = [];
  if (r.coinCost > 0) parts.push(`🪙 ${r.coinCost.toLocaleString('en-US')}`);
  if (r.gemCost > 0) parts.push(`💠 ${r.gemCost.toLocaleString('en-US')}`);
  return parts.join(' · ');
}
