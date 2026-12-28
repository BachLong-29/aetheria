'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/Button';
import { DatePicker } from '@/components/ui/DatePicker';
import { Modal, ModalBody, ModalFoot, ModalHead } from '@/components/ui/Modal';
import { cn } from '@/libs/utils';
import type { Debt, DebtDirection } from '@/types/finance';

import { useSaveDebt } from '../hooks/useDebts';
import { todayKey } from '../utils';
import { AmountInput, Field, fromDay, inputClass, toDay } from './DebtFields';

interface Props {
  open: boolean;
  onClose: () => void;
  /** Pass a debt to edit it; omit to create a new one. */
  debt?: Debt | null;
}

export function DebtFormModal({ open, onClose, debt }: Props) {
  const t = useTranslations('finance');
  const save = useSaveDebt(t('debts.saveFailed'));

  const [direction, setDirection] = useState<DebtDirection>('borrowed');
  const [person, setPerson] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayKey());
  const [dueDate, setDueDate] = useState('');
  const [note, setNote] = useState('');

  // Re-seeded during render on open, like the other finance forms.
  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setDirection(debt?.direction ?? 'borrowed');
      setPerson(debt?.person ?? '');
      setAmount(debt ? String(debt.amount) : '');
      setDate(debt?.date ?? todayKey());
      setDueDate(debt?.dueDate ?? '');
      setNote(debt?.note ?? '');
    }
  }

  const canSave = person.trim().length > 0 && Number(amount) > 0 && !save.isPending;

  function handleSubmit() {
    if (!canSave) return;
    save.mutate(
      {
        id: debt?.id,
        direction,
        person: person.trim(),
        amount: Number(amount),
        date,
        dueDate: dueDate || undefined,
        note: note.trim() || undefined,
      },
      { onSuccess: onClose },
    );
  }

  return (
    <Modal open={open} onClose={onClose} maxWidth="440px">
      <ModalHead
        tag={t('debts.formTag')}
        title={debt ? '✎ ' + t('debts.editTitle') : '＋ ' + t('debts.newTitle')}
      />
      <form
        className="contents"
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmit();
        }}
      >
        <ModalBody className="flex flex-col gap-4">
          <div className="flex gap-2">
            {(['borrowed', 'lent'] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setDirection(value)}
                aria-pressed={direction === value}
                className={cn(
                  'flex-1 rounded-[var(--r-sm)] border px-2 py-2 text-[11px] font-bold uppercase tracking-[0.04em] transition-colors',
                  direction === value
                    ? 'border-[var(--gold)] text-[var(--gold)]'
                    : 'border-[var(--border)] text-[var(--text-mid)] hover:text-[var(--text-hi)]',
                )}
              >
                {t(`debts.${value}`)}
              </button>
            ))}
          </div>

          <Field label={t('debts.person')}>
            <input
              className={inputClass}
              aria-label={t('debts.person')}
              value={person}
              onChange={(e) => setPerson(e.target.value)}
              maxLength={80}
              autoFocus
            />
          </Field>

          <Field label={t('debts.amount')}>
            <AmountInput label={t('debts.amount')} value={amount} onChange={setAmount} />
          </Field>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label={t('debts.date')}>
              <DatePicker value={fromDay(date)} onChange={(d) => setDate(toDay(d))} />
            </Field>
            <Field label={t('debts.dueDate')}>
              <DatePicker
                value={dueDate ? fromDay(dueDate) : null}
                onChange={(d) => setDueDate(toDay(d))}
                onClear={() => setDueDate('')}
                placeholder={t('debts.noDueDate')}
              />
            </Field>
          </div>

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
          <Button type="button" variant="ghost" onClick={onClose} disabled={save.isPending}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" variant="primary" disabled={!canSave} isLoading={save.isPending}>
            ✦ {debt ? t('common.save') : t('common.create')}
          </Button>
        </ModalFoot>
      </form>
    </Modal>
  );
}
