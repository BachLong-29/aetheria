import type { Reward } from '@/types';

import { toWorldShop } from './world-shop';

const reward = (patch: Partial<Reward>): Reward => ({
  id: 'r',
  userId: 'u',
  name: 'Coffee',
  color: 'gold',
  rarity: 'common',
  status: 'active',
  coinCost: 100,
  active: true,
  createdAt: '',
  updatedAt: '',
  ...patch,
});

const hero = { level: 5, rank: 'D', coins: 500, gems: 3 };
const lockOf = (patch: Partial<Reward>) => toWorldShop([reward(patch)], hero)[0]?.lock;

describe('toWorldShop', () => {
  it('leaves out rewards that are deleted or switched off', () => {
    const shop = toWorldShop(
      [
        reward({ id: 'a' }),
        reward({ id: 'b', status: 'inactive' }),
        reward({ id: 'c', active: false }),
      ],
      hero,
    );

    expect(shop.map((r) => r.id)).toEqual(['a']);
  });

  it('says why a reward cannot be redeemed, in the order the server checks', () => {
    expect(lockOf({})).toBeNull();
    expect(lockOf({ status: 'sold_out', unlockCondition: { minLevel: 9 } })).toBe('soldOut');
    expect(lockOf({ stock: 0 })).toBe('soldOut');
    expect(lockOf({ coinCost: undefined })).toBe('unpriced');
    expect(lockOf({ unlockCondition: { minLevel: 9, minRank: 'S' } })).toBe('level');
    expect(lockOf({ unlockCondition: { minRank: 'S' }, coinCost: 9999 })).toBe('rank');
    expect(lockOf({ coinCost: 501 })).toBe('funds');
    expect(lockOf({ gemCost: 4 })).toBe('funds');
  });

  it('puts what can be redeemed first, then the cheapest', () => {
    const shop = toWorldShop(
      [
        reward({ id: 'locked', coinCost: 10, unlockCondition: { minLevel: 9 } }),
        reward({ id: 'dear', coinCost: 400 }),
        reward({ id: 'cheap', coinCost: 50 }),
      ],
      hero,
    );

    expect(shop.map((r) => r.id)).toEqual(['cheap', 'dear', 'locked']);
  });

  it('carries what the world draws', () => {
    const [item] = toWorldShop(
      [
        reward({
          description: 'Flat white',
          icon: '☕',
          rarity: 'epic',
          gemCost: 2,
          stock: 4,
          unlockCondition: { minLevel: 2, minRank: 'E' },
        }),
      ],
      hero,
    );

    expect(item).toMatchObject({
      name: 'Coffee',
      desc: 'Flat white',
      rarity: 'epic',
      coins: 100,
      gems: 2,
      stock: 4,
      minLevel: 2,
      minRank: 'E',
      art: { text: '☕' },
    });
  });

  it('reads unlimited stock as null', () => {
    expect(toWorldShop([reward({})], hero)[0]?.stock).toBeNull();
  });
});
