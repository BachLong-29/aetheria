'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/Button';
import { DatePicker } from '@/components/ui/DatePicker';
import { Modal, ModalBody, ModalFoot, ModalHead } from '@/components/ui/Modal';
import { debtState } from '@/libs/finance/debt';
import type { Debt } from '@/types/finance';

import { useAddDebtPayment } from '../hooks/useDebts';
import { formatCurrency, todayKey } from '../utils';
import { AmountInput, Field, fromDay, inputClass, toDay } from './DebtFields';

export function DebtPaymentModal({ debt, onClose }: { debt: Debt | null; onClose: () => void }) {
  const t = useTranslations('finance');
  const addPayment = useAddDebtPayment(t('debts.saveFailed'));
  const remaining = debt ? debtState(debt, todayKey()).remaining : 0;

  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayKey());
  const [note, setNote] = useState('');

  // Starts at paying it all off each time a debt is opened.
  const [prevId, setPrevId] = useState<string | undefined>();
  if (debt?.id !== prevId) {
    setPrevId(debt?.id);
    if (debt) {
      setAmount(String(remaining));
      setDate(todayKey());
      setNote('');
    }
  }

  const tooMuch = Number(amount) > remaining;
  const canSave = Number(amount) > 0 && !tooMuch && !addPayment.isPending;

  function handleSubmit() {
    if (!debt || !canSave) return;
    addPayment.mutate(
      { id: debt.id, amount: Number(amount), date, note: note.trim() || undefined },
      { onSuccess: onClose },
    );
  }

  return (
    <Modal open={!!debt} onClose={onClose} maxWidth="400px">
      <ModalHead tag={debt?.person ?? ''} title={t('debts.payTitle')} />
      <form
        className="contents"
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmit();
        }}
      >
        <ModalBody className="flex flex-col gap-4">
          <Field label={t('debts.amount')}>
            <AmountInput label={t('debts.amount')} value={amount} onChange={setAmount} autoFocus />
            <span className={tooMuch ? 'text-[11px] text-[var(--rose)]' : hint}>
              {t('debts.remaining', { amount: formatCurrency(remaining) })}
            </span>
          </Field>
          <Field label={t('debts.date')}>
            <DatePicker value={fromDay(date)} onChange={(d) => setDate(toDay(d))} />
          </Field>
          <Field label={t('debts.note')}>
            <input
              className={inputClass}
              aria-label={t('debts.note')}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={200}
            />
          </Field>
        </ModalBody>
        <ModalFoot>
          <Button type="button" variant="ghost" onClick={onClose} disabled={addPayment.isPending}>
            {t('common.cancel')}
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={!canSave}
            isLoading={addPayment.isPending}
          >
            ✦ {t('common.save')}
          </Button>
        </ModalFoot>
      </form>
    </Modal>
  );
}

const hint = 'text-[11px] text-[var(--text-lo)]';
