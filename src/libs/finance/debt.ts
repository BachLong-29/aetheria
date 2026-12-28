import type { Debt, DebtDirection } from '@/types/finance';

export interface DebtState {
  paid: number;
  remaining: number;
  settled: boolean;
  overdue: boolean;
}

/** Everything about a debt follows from its payments; nothing of it is stored. */
export function debtState(debt: Debt, today: string): DebtState {
  const paid = debt.payments.reduce((sum, p) => sum + p.amount, 0);
  const remaining = Math.max(debt.amount - paid, 0);
  const settled = remaining === 0;
  return { paid, remaining, settled, overdue: !settled && !!debt.dueDate && debt.dueDate < today };
}

/** Nearest due date first; without one, the newest first. */
export function sortDebts(debts: readonly Debt[]): Debt[] {
  return [...debts].sort((a, b) => {
    if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
    if (a.dueDate || b.dueDate) return a.dueDate ? -1 : 1;
    return b.date.localeCompare(a.date);
  });
}

export function debtTotals(debts: readonly Debt[]): Record<DebtDirection, number> {
  const totals = { borrowed: 0, lent: 0 };
  for (const debt of debts) totals[debt.direction] += debtState(debt, '').remaining;
  return totals;
}
