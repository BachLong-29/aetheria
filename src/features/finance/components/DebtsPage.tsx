'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { SkelBlock } from '@/components/ui/Skeleton';
import { GoldPanel } from '@/components/common/GoldPanel';
import { debtState, debtTotals, sortDebts } from '@/libs/finance/debt';
import type { Debt, DebtPayment } from '@/types/finance';

import { useDebts, useDeleteDebt, useDeleteDebtPayment } from '../hooks/useDebts';
import { useFinanceUIStore } from '../stores/finance-ui.store';
import { AMOUNT_MASK, formatCurrency, todayKey } from '../utils';
import { DebtCard } from './DebtCard';
import { DebtFormModal } from './DebtFormModal';
import { DebtPaymentModal } from './DebtPaymentModal';
import { FinancePageHeader } from './FinancePageHeader';

const DIRECTIONS = ['borrowed', 'lent'] as const;

export function DebtsPage() {
  const t = useTranslations('finance');
  const { data: debts = [], isLoading, isError } = useDebts();
  const deleteDebt = useDeleteDebt(t('debts.saveFailed'));
  const deletePayment = useDeleteDebtPayment(t('debts.saveFailed'));
  const amountsHidden = useFinanceUIStore((s) => s.amountsHidden);
  const toggleAmountsHidden = useFinanceUIStore((s) => s.toggleAmountsHidden);

  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Debt | null>(null);
  const [paying, setPaying] = useState<Debt | null>(null);
  const [deleting, setDeleting] = useState<Debt | null>(null);
  const [undoing, setUndoing] = useState<{ debt: Debt; payment: DebtPayment } | null>(null);
  const [showSettled, setShowSettled] = useState(false);

  const today = todayKey();
  const totals = debtTotals(debts);
  const sorted = sortDebts(debts);
  const open = sorted.filter((d) => !debtState(d, today).settled);
  const settled = sorted.filter((d) => debtState(d, today).settled);
  const money = (n: number) => (amountsHidden ? AMOUNT_MASK : formatCurrency(n));

  const cards = (list: Debt[]) => (
    <ul className="flex flex-col gap-3">
      {list.map((debt) => (
        <DebtCard
          key={debt.id}
          debt={debt}
          amountsHidden={amountsHidden}
          onPay={setPaying}
          onEdit={setEditing}
          onDelete={setDeleting}
          onDeletePayment={(d, payment) => setUndoing({ debt: d, payment })}
        />
      ))}
    </ul>
  );

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 sm:gap-4 sm:p-4">
        <FinancePageHeader
          className="shrink-0"
          title={t('debts.title')}
          controls={
            <button
              type="button"
              onClick={toggleAmountsHidden}
              aria-label={amountsHidden ? t('overview.showAmounts') : t('overview.hideAmounts')}
              aria-pressed={amountsHidden}
              className="flex h-9 w-9 items-center justify-center rounded-[var(--r-sm)] border border-[var(--border)] text-[13px] text-[var(--text-mid)] transition-colors hover:border-[var(--gold)]"
            >
              {amountsHidden ? '🙈' : '👁'}
            </button>
          }
          stat={
            <div className="grid grid-cols-2 gap-3">
              {DIRECTIONS.map((direction) => (
                <div key={direction} className="min-w-0">
                  <p className="truncate text-[11px] text-[var(--text-mid)]">
                    {t(`debts.total.${direction}`)}
                  </p>
                  <p className="truncate text-[18px] font-bold tabular-nums text-[var(--gold)] [font-family:var(--f-title)] sm:text-[24px]">
                    {money(totals[direction])}
                  </p>
                </div>
              ))}
            </div>
          }
          subtitle={t('debts.subtitle')}
          action={{ label: t('debts.add'), onClick: () => setAdding(true) }}
        />

        {isLoading ? (
          <SkelBlock className="h-[140px] shrink-0 rounded-[var(--r-lg)]" />
        ) : isError ? (
          <p className="text-[13px] text-[var(--rose)]">{t('debts.loadFailed')}</p>
        ) : (
          <div className="grid shrink-0 grid-cols-1 items-start gap-3 lg:grid-cols-2 lg:gap-4">
            {DIRECTIONS.map((direction) => {
              const list = open.filter((d) => d.direction === direction);
              return (
                <GoldPanel key={direction} background={false} className="flex flex-col">
                  <h2 className="border-b border-[var(--border)] px-[14px] pb-[8px] pt-[10px] text-[10px] font-bold uppercase tracking-[0.15em] text-[var(--gold)]">
                    {t(`debts.${direction}`)}
                  </h2>
                  <div className="p-3">
                    {list.length > 0 ? (
                      cards(list)
                    ) : (
                      <p className="py-6 text-center text-[12px] text-[var(--text-lo)]">
                        {t('debts.empty')}
                      </p>
                    )}
                  </div>
                </GoldPanel>
              );
            })}
          </div>
        )}

        {settled.length > 0 && (
          <div className="flex shrink-0 flex-col gap-3">
            <button
              type="button"
              onClick={() => setShowSettled((v) => !v)}
              aria-expanded={showSettled}
              className="self-start text-[12px] font-bold text-[var(--text-mid)] hover:text-[var(--text-hi)]"
            >
              {showSettled ? '▾' : '▸'} {t('debts.settled', { count: settled.length })}
            </button>
            {showSettled && cards(settled)}
          </div>
        )}
      </div>

      <DebtFormModal open={adding} onClose={() => setAdding(false)} />
      <DebtFormModal open={!!editing} onClose={() => setEditing(null)} debt={editing} />
      <DebtPaymentModal debt={paying} onClose={() => setPaying(null)} />

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() =>
          deleting && deleteDebt.mutate(deleting.id, { onSettled: () => setDeleting(null) })
        }
        icon="🗑"
        title={t('debts.deleteTitle')}
        message={t('debts.deleteBody', { name: deleting?.person ?? '' })}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        loading={deleteDebt.isPending}
      />
      <ConfirmDialog
        open={!!undoing}
        onClose={() => setUndoing(null)}
        onConfirm={() =>
          undoing &&
          deletePayment.mutate(
            { id: undoing.debt.id, paymentId: undoing.payment.id },
            { onSettled: () => setUndoing(null) },
          )
        }
        icon="🗑"
        title={t('debts.removePayment')}
        message={t('debts.removePaymentBody', {
          amount: formatCurrency(undoing?.payment.amount ?? 0),
        })}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        loading={deletePayment.isPending}
      />
    </>
  );
}
