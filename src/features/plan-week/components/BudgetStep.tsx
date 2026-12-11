'use client';

import { useTranslations } from 'next-intl';

import { Select } from '@/components/ui/Select';

import { formatCurrency, getMonthRange } from '@/features/finance/utils';
import { useBudgets } from '@/features/finance/hooks/useBudgets';
import { useFinanceCategories } from '@/features/finance/hooks/useFinanceCategories';
import { useTransactions } from '@/features/finance/hooks/useTransactions';
import { useUpdateTransaction } from '@/features/finance/hooks/useUpdateTransaction';
import { cn } from '@/libs/utils';

import { isUncategorizedCategory, uncategorizedTransactions } from '../utils/uncategorized';
import { budgetPace, sortBudgets, weekMonths } from '../utils/week-plan';
import { StepShell } from './StepShell';

export function BudgetStep({ weekStart, today }: { weekStart: string; today: string }) {
  const t = useTranslations('planWeek');
  return (
    <StepShell title={t('budget.title')} hint={t('budget.hint')}>
      {weekMonths(weekStart).map((month) => (
        <MonthBudgets key={month} month={month} today={today} />
      ))}
    </StepShell>
  );
}

function MonthBudgets({ month, today }: { month: string; today: string }) {
  const t = useTranslations('planWeek');
  const { data: budgets = [], isLoading } = useBudgets(month);
  const list = sortBudgets(budgets);

  return (
    <div className="rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--panel)] p-3">
      <div className="mb-2 text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--gold)] [font-family:var(--f-title)]">
        {month}
      </div>
      {isLoading ? (
        <p className="text-[12px] text-[var(--text-lo)]">…</p>
      ) : list.length === 0 ? (
        <p className="text-[12px] text-[var(--text-lo)]">{t('budget.empty')}</p>
      ) : (
        <div className="flex flex-col gap-3">
          {list.map((b) => {
            const pace = budgetPace(b, today);
            const over = pace.remaining < 0;
            return (
              <div key={b.id} className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[13px] text-[var(--text-hi)]">
                  <span>{b.categoryId === null ? t('budget.overall') : b.categoryName}</span>
                  <span className={cn('text-[12px]', over && 'text-[var(--rose)]')}>
                    {formatCurrency(b.spent)} / {formatCurrency(b.limit)} (
                    {Math.round(b.percentage)}%)
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-[var(--bg-3)]">
                  <div
                    className={cn('h-full', over ? 'bg-[var(--rose)]' : 'bg-[var(--gold)]')}
                    style={{ width: `${Math.min(100, Math.max(0, b.percentage))}%` }}
                  />
                </div>
                <div className="text-[11px] text-[var(--text-lo)]">
                  {over
                    ? t('budget.over', { amount: formatCurrency(-pace.remaining) })
                    : pace.daysLeft === 0
                      ? t('budget.leftOnly', { amount: formatCurrency(pace.remaining) })
                      : t('budget.left', {
                          amount: formatCurrency(pace.remaining),
                          days: pace.daysLeft,
                          perDay: formatCurrency(pace.perDay),
                        })}
                </div>
              </div>
            );
          })}
        </div>
      )}
      <UncategorizedList month={month} />
    </div>
  );
}

/** Transactions of the month still filed under "uncategorized", each with a picker to sort it. */
function UncategorizedList({ month }: { month: string }) {
  const t = useTranslations('planWeek');
  const range = getMonthRange(month);
  const { data: transactions = [] } = useTransactions(range);
  const { data: categories = [] } = useFinanceCategories();
  const { mutate: update, isPending } = useUpdateTransaction();
  const list = uncategorizedTransactions(transactions, categories);

  if (list.length === 0) return null;

  return (
    <div className="mt-3 border-t border-[var(--border)] pt-3">
      <div className="mb-2 text-[12px] font-bold text-[var(--text-hi)]">
        {t('budget.uncategorized', { count: list.length })}
      </div>
      <div className="flex flex-col gap-1.5">
        {list.map((tx) => {
          const choices = categories.filter(
            (c) => c.type === tx.type && !isUncategorizedCategory(c),
          );
          return (
            <div key={tx.id} className="flex flex-wrap items-center gap-2 text-[12px]">
              <span className="w-[76px] shrink-0 text-[var(--text-lo)]">
                {tx.date.slice(0, 10)}
              </span>
              <span className="min-w-0 flex-1 truncate text-[var(--text-hi)]">
                {tx.note || '—'}
              </span>
              <span
                className={cn(tx.type === 'expense' ? 'text-[var(--rose)]' : 'text-[var(--mint)]')}
              >
                {tx.type === 'expense' ? '−' : '+'}
                {formatCurrency(tx.amount)}
              </span>
              <Select
                value=""
                disabled={isPending}
                placeholder={t('budget.categorize')}
                searchable
                containerClassName="w-[180px]"
                options={choices.map((c) => ({ value: c.id, label: c.name }))}
                onValueChange={(categoryId) => categoryId && update({ id: tx.id, categoryId })}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
