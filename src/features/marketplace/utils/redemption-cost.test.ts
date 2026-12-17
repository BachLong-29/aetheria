import { redemptionCost } from './redemption-cost';

describe('redemptionCost', () => {
  it('shows coins only', () => {
    expect(redemptionCost({ coinCost: 120, gemCost: 0 })).toBe('🪙 120');
  });
  it('shows gems only', () => {
    expect(redemptionCost({ coinCost: 0, gemCost: 5 })).toBe('💠 5');
  });
  it('shows both, coins first, with thousands separators', () => {
    expect(redemptionCost({ coinCost: 1200, gemCost: 5 })).toBe('🪙 1,200 · 💠 5');
  });
  it('is empty when free', () => {
    expect(redemptionCost({ coinCost: 0, gemCost: 0 })).toBe('');
  });
});
