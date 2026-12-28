import { z } from 'zod';

import type { IDebt } from '@/server/models/debt.model';
import type { Debt } from '@/types/finance';

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const amount = z.number().int().positive().max(999_999_999_999);
const note = z.string().trim().max(200);

export const createDebtSchema = z.object({
  direction: z.enum(['borrowed', 'lent']),
  person: z.string().trim().min(1).max(80),
  amount,
  date: day,
  dueDate: day.optional(),
  note: note.optional(),
});

export const updateDebtSchema = createDebtSchema
  .partial()
  .extend({ dueDate: day.nullable().optional(), note: note.nullable().optional() });

export const paymentSchema = z.object({ amount, date: day, note: note.optional() });

/** What has been paid on the stored document, for conditions inside an update. */
export const PAID_EXPR = { $sum: '$payments.amount' };

const toDay = (d: Date) => d.toISOString().substring(0, 10);

export function serializeDebt(d: IDebt): Debt {
  return {
    id: d._id.toString(),
    direction: d.direction,
    person: d.person,
    amount: d.amount,
    date: toDay(d.date),
    dueDate: d.dueDate ? toDay(d.dueDate) : undefined,
    note: d.note || undefined,
    payments: d.payments.map((p) => ({
      id: p._id.toString(),
      amount: p.amount,
      date: toDay(p.date),
      note: p.note || undefined,
    })),
  };
}
