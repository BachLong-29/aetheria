import type { FinanceCategory, Transaction } from '@/types/finance';

import { UNCATEGORIZED_NAME, uncategorizedTransactions } from './uncategorized';

const category = (id: string, name: string, type: 'expense' | 'income' = 'expense') =>
  ({ id, name, type }) as FinanceCategory;

const tx = (id: string, categoryId: string, date: string) =>
  ({ id, categoryId, date, type: 'expense', amount: 1 }) as Transaction;

describe('uncategorizedTransactions', () => {
  const categories = [category('c1', 'Food'), category('c2', UNCATEGORIZED_NAME)];

  it('keeps the transactions filed under the uncategorized category', () => {
    const result = uncategorizedTransactions(
      [tx('a', 'c1', '2026-12-01'), tx('b', 'c2', '2026-12-02')],
      categories,
    );
    expect(result.map((t) => t.id)).toEqual(['b']);
  });

  it('matches the category name ignoring case and spaces', () => {
    const result = uncategorizedTransactions(
      [tx('a', 'c9', '2026-12-01')],
      [category('c9', '  chưa phân loại ')],
    );
    expect(result.map((t) => t.id)).toEqual(['a']);
  });

  it('counts a transaction whose category no longer exists', () => {
    const result = uncategorizedTransactions([tx('a', 'gone', '2026-12-01')], categories);
    expect(result.map((t) => t.id)).toEqual(['a']);
  });

  it('lists the newest first', () => {
    const result = uncategorizedTransactions(
      [tx('old', 'c2', '2026-12-01'), tx('new', 'c2', '2026-12-09')],
      categories,
    );
    expect(result.map((t) => t.id)).toEqual(['new', 'old']);
  });
});
