import type { Budget, FinanceCategory, Transaction, Wallet } from '@/types';

import { toWorldTreasury } from './world-treasury';

const wallet = (patch: Partial<Wallet>): Wallet =>
  ({
    id: 'w',
    name: 'Bank',
    type: 'bank',
    icon: '🏦',
    color: 'blue',
    currency: 'VND',
    balance: 100,
    active: true,
    ...patch,
  }) as Wallet;
const budget = (id: string, spent: number): Budget =>
  ({ id, categoryId: id, categoryName: id, limit: 100, spent }) as Budget;
const move = (patch: Partial<Transaction>): Transaction =>
  ({
    id: 't',
    walletId: 'w',
    categoryId: 'food',
    type: 'expense',
    amount: 5,
    date: '2026-12-20',
    overdraft: false,
    ...patch,
  }) as Transaction;
const category = (id: string, excludeFromTotals = false): FinanceCategory =>
  ({ id, name: id, type: 'expense', icon: '🍜', excludeFromTotals }) as FinanceCategory;

const build = (patch: Partial<Parameters<typeof toWorldTreasury>[0]> = {}) =>
  toWorldTreasury({
    wallets: [wallet({})],
    budgets: [],
    categories: [category('food'), category('fix', true)],
    transactions: [],
    goldValue: 0,
    month: '2026-12',
    ...patch,
  });

describe('toWorldTreasury', () => {
  it('is left out without wallets, and says which other part is missing', () => {
    expect(build({ wallets: null })).toBeNull();
    expect(build()?.missing).toEqual([]);
    expect(build({ budgets: null, transactions: null })?.missing).toEqual(['budgets', 'recent']);
    expect(build({ categories: null, goldValue: null })?.missing).toEqual(['categories', 'gold']);
  });

  it('totals in đồng when any wallet is, as gold is priced in it', () => {
    const usd = wallet({ id: 'usd', currency: 'USD' });
    expect(build({ wallets: [usd, wallet({})] })?.currency).toBe('VND');
    expect(build({ wallets: [usd] })?.currency).toBe('USD');
  });

  it('leaves out closed wallets', () => {
    const wallets = [wallet({ id: 'a' }), wallet({ id: 'b', active: false })];
    expect(build({ wallets })?.wallets.map((w) => w.id)).toEqual(['a']);
  });

  it('gives the places on the isle to the budgets nearest their limit, in their own order', () => {
    const budgets = [10, 20, 1, 90, 30, 40, 50, 120].map((spent, i) => budget(`b${i}`, spent));
    expect(build({ budgets })?.budgets.map((b) => b.id)).toEqual([
      'b0',
      'b1',
      'b3',
      'b4',
      'b5',
      'b6',
      'b7',
      'b2',
    ]);
  });

  it('counts towards budgets only what the server does', () => {
    const transactions = [
      move({ id: 'yes' }),
      move({ id: 'income', type: 'income' }),
      move({ id: 'overdraft', overdraft: true }),
      move({ id: 'excluded', categoryId: 'fix' }),
      move({ id: 'before', date: '2026-11-30' }),
    ];
    const counted = build({ transactions })?.recent.filter((t) => t.counts);
    expect(counted?.map((t) => t.id)).toEqual(['yes']);
  });

  it('keeps this month’s spending however long the list is', () => {
    const others = Array.from({ length: 80 }, (_, i) => move({ id: `i${i}`, type: 'income' }));
    const recent = build({ transactions: [...others, move({ id: 'last' })] })?.recent;
    expect(recent).toHaveLength(61);
    expect(recent?.at(-1)?.id).toBe('last');
  });
});
