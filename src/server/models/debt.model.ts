import type { Document } from 'mongoose';
import mongoose, { Schema } from 'mongoose';

import type { DebtDirection } from '@/types/finance';

export interface IDebtPayment {
  _id: mongoose.Types.ObjectId;
  amount: number;
  date: Date;
  note?: string;
}

export interface IDebt extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  direction: DebtDirection;
  person: string;
  amount: number;
  date: Date;
  dueDate?: Date;
  note?: string;
  payments: IDebtPayment[];
  createdAt: Date;
  updatedAt: Date;
}

const paymentSchema = new Schema<IDebtPayment>({
  amount: { type: Number, required: true, min: 1 },
  date: { type: Date, required: true },
  note: { type: String, trim: true, maxlength: 200 },
});

const debtSchema = new Schema<IDebt>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    direction: { type: String, enum: ['borrowed', 'lent'], required: true },
    person: { type: String, required: true, trim: true, maxlength: 80 },
    amount: { type: Number, required: true, min: 1 },
    date: { type: Date, required: true },
    dueDate: { type: Date },
    note: { type: String, trim: true, maxlength: 200 },
    payments: { type: [paymentSchema], default: [] },
  },
  { timestamps: true },
);

if (process.env.NODE_ENV === 'development') {
  delete (mongoose.models as Record<string, unknown>).Debt;
}

export const DebtModel =
  (mongoose.models.Debt as mongoose.Model<IDebt>) ?? mongoose.model<IDebt>('Debt', debtSchema);
