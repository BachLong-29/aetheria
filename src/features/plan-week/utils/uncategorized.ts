import type { FinanceCategory, Transaction } from '@/types/finance';

/** The category the bank webhook files a transaction under when no keyword matched. */
export const UNCATEGORIZED_NAME = 'Chưa phân loại';

const normalize = (name: string) => name.trim().toLowerCase();

/** Whether `category` is the "uncategorized" placeholder rather than a real choice. */
export const isUncategorizedCategory = (category: Pick<FinanceCategory, 'name'>): boolean =>
  normalize(category.name) === normalize(UNCATEGORIZED_NAME);

/**
 * Transactions still waiting for a real category: filed under the uncategorized category, or
 * under one that no longer exists. Newest first.
 */
export function uncategorizedTransactions(
  transactions: readonly Transaction[],
  categories: readonly FinanceCategory[],
): Transaction[] {
  const byId = new Map(categories.map((c) => [c.id, c]));
  return transactions
    .filter((t) => {
      const category = byId.get(t.categoryId);
      return !category || isUncategorizedCategory(category);
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}
