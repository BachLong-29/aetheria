'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';

import { Button } from '@/components/ui/Button';
import { debtState } from '@/libs/finance/debt';
import { cn } from '@/libs/utils';
import type { Debt, DebtPayment } from '@/types/finance';

import { AMOUNT_MASK, formatCurrency, todayKey } from '../utils';
import { fromDay } from './DebtFields';

interface Props {
  debt: Debt;
  amountsHidden: boolean;
  onPay: (debt: Debt) => void;
  onEdit: (debt: Debt) => void;
  onDelete: (debt: Debt) => void;
  onDeletePayment: (debt: Debt, payment: DebtPayment) => void;
}

export function DebtCard({ debt, amountsHidden, onPay, onEdit, onDelete, onDeletePayment }: Props) {
  const t = useTranslations('finance');
  const locale = useLocale();
  const [showHistory, setShowHistory] = useState(false);
  const { paid, remaining, settled, overdue } = debtState(debt, todayKey());

  const money = (n: number) => (amountsHidden ? AMOUNT_MASK : formatCurrency(n));
  const day = (d: string) =>
    fromDay(d).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <li
      className={cn(
        'flex flex-col gap-2 rounded-[var(--r-lg)] border bg-[var(--surface-2)] p-3',
        overdue ? 'border-[var(--rose)]' : 'border-[var(--border)]',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[14px] font-bold text-[var(--text-hi)]">{debt.person}</p>
          <p className="text-[11px] text-[var(--text-lo)]">
            {day(debt.date)}
            {debt.dueDate && (
              <span className={overdue ? 'font-bold text-[var(--rose)]' : undefined}>
                {' · '}
                {t(overdue ? 'debts.overdue' : 'debts.due', { date: day(debt.dueDate) })}
              </span>
            )}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p
            className={cn(
              'text-[15px] font-bold tabular-nums',
              settled ? 'text-[var(--mint)]' : 'text-[var(--text-hi)]',
            )}
          >
            {settled ? `✓ ${money(debt.amount)}` : money(remaining)}
          </p>
          {!settled && (
            <p className="text-[11px] tabular-nums text-[var(--text-lo)]">
              {t('debts.ofTotal', { amount: money(debt.amount) })}
            </p>
          )}
        </div>
      </div>

      {debt.note && <p className="break-words text-[12px] text-[var(--text-mid)]">{debt.note}</p>}

      <div
        role="progressbar"
        aria-label={t('debts.paid', { amount: money(paid) })}
        aria-valuemin={0}
        aria-valuemax={debt.amount}
        aria-valuenow={paid}
        className="h-1.5 overflow-hidden rounded-full bg-[var(--border)]"
      >
        <div
          className="h-full bg-[var(--mint)]"
          style={{ width: `${Math.min((paid / debt.amount) * 100, 100)}%` }}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {!settled && (
          <Button size="sm" variant="primary" onClick={() => onPay(debt)}>
            {t('debts.pay')}
          </Button>
        )}
        {debt.payments.length > 0 && (
          <Button
            size="sm"
            variant="ghost"
            aria-expanded={showHistory}
            onClick={() => setShowHistory((v) => !v)}
          >
            {t('debts.history', { count: debt.payments.length })}
          </Button>
        )}
        <span className="flex-1" />
        <Button size="sm" variant="ghost" onClick={() => onEdit(debt)}>
          {t('common.edit')}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => onDelete(debt)}>
          {t('common.delete')}
        </Button>
      </div>

      {showHistory && (
        <ul className="flex flex-col gap-1 border-t border-[var(--border)] pt-2">
          {debt.payments.map((payment) => (
            <li key={payment.id} className="flex items-center gap-2 text-[12px]">
              <span className="shrink-0 text-[var(--text-lo)]">{day(payment.date)}</span>
              <span className="min-w-0 flex-1 truncate text-[var(--text-mid)]">{payment.note}</span>
              <span className="shrink-0 font-bold tabular-nums text-[var(--text-hi)]">
                {money(payment.amount)}
              </span>
              <button
                type="button"
                onClick={() => onDeletePayment(debt, payment)}
                aria-label={t('debts.removePayment')}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--r-sm)] text-[var(--text-lo)] transition-colors hover:text-[var(--rose)]"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
