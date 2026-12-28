import type { Debt } from '@/types/finance';

import { debtState, debtTotals, sortDebts } from './debt';

const debt = (patch: Partial<Debt>): Debt => ({
  id: 'd',
  direction: 'borrowed',
  person: 'An',
  amount: 500_000,
  date: '2026-12-01',
  payments: [],
  ...patch,
});
const paid = (amount: number) => ({ id: `p${amount}`, amount, date: '2026-12-02' });

describe('debtState', () => {
  it('adds up what has been paid', () => {
    expect(debtState(debt({ payments: [paid(100_000), paid(150_000)] }), '2026-12-28')).toEqual({
      paid: 250_000,
      remaining: 250_000,
      settled: false,
      overdue: false,
    });
  });

  it('settles once nothing is left, however late that was', () => {
    const state = debtState(
      debt({ dueDate: '2026-12-10', payments: [paid(500_000)] }),
      '2026-12-28',
    );

    expect(state).toMatchObject({ remaining: 0, settled: true, overdue: false });
  });

  it('is overdue only after the due date', () => {
    const d = debt({ dueDate: '2026-12-28' });

    expect(debtState(d, '2026-12-28').overdue).toBe(false);
    expect(debtState(d, '2026-12-29').overdue).toBe(true);
  });
});

describe('sortDebts', () => {
  it('puts the nearest due date first and those without one last', () => {
    const sorted = sortDebts([
      debt({ id: 'none-old', date: '2026-01-01' }),
      debt({ id: 'later', dueDate: '2027-02-01' }),
      debt({ id: 'none-new', date: '2026-12-01' }),
      debt({ id: 'soon', dueDate: '2026-12-30' }),
    ]);

    expect(sorted.map((d) => d.id)).toEqual(['soon', 'later', 'none-new', 'none-old']);
  });
});

describe('debtTotals', () => {
  it('sums what is still outstanding in each direction', () => {
    expect(
      debtTotals([
        debt({ payments: [paid(200_000)] }),
        debt({ amount: 100_000 }),
        debt({ direction: 'lent', amount: 900_000 }),
        debt({ direction: 'lent', payments: [paid(500_000)] }),
      ]),
    ).toEqual({ borrowed: 400_000, lent: 900_000 });
  });
});
