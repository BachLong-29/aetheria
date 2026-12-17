import mongoose from 'mongoose';

import { FinanceCategoryModel } from '@/server/models/finance-category.model';
import { NotificationModel } from '@/server/models/notification.model';
import { TransactionModel } from '@/server/models/transaction.model';
import { enforceNotificationCap } from '@/server/services/notification-cleanup';
import {
  buildUncategorizedNotification,
  isUncategorizedName,
  resolvedNotificationIds,
  UNCATEGORIZED_TX_TYPE,
} from '@/server/services/uncategorized-notification-logic';

interface NewUncategorized {
  userId: mongoose.Types.ObjectId;
  transactionId: mongoose.Types.ObjectId;
  type: 'income' | 'expense';
  amount: number;
  note?: string;
}

/**
 * Remind the user to categorize one bank transaction. Idempotent on its dedupe key, so a
 * repeated webhook delivery never adds a second one.
 */
export async function notifyUncategorized(input: NewUncategorized): Promise<void> {
  const fields = buildUncategorizedNotification({
    transactionId: input.transactionId.toString(),
    type: input.type,
    amount: input.amount,
    note: input.note,
  });

  await NotificationModel.updateOne(
    { userId: input.userId, dedupeKey: fields.dedupeKey },
    { $setOnInsert: { userId: input.userId, ...fields } },
    { upsert: true },
  );
  await enforceNotificationCap(input.userId);
}

/**
 * Delete the user's uncategorized-transaction reminders whose transaction has since been given a
 * category or deleted. Run when the bell is read, so every way of editing or deleting a
 * transaction is covered without each route having to know about notifications.
 */
export async function pruneResolvedUncategorized(userId: string): Promise<void> {
  const uid = new mongoose.Types.ObjectId(userId);
  const reminders = await NotificationModel.find({ userId: uid, type: UNCATEGORIZED_TX_TYPE })
    .select('_id entityId')
    .lean();
  if (reminders.length === 0) return;

  const txIds = reminders
    .map((n) => n.entityId)
    .filter((id): id is string => !!id && mongoose.isValidObjectId(id));
  const transactions = txIds.length
    ? await TransactionModel.find({ userId: uid, _id: { $in: txIds } })
        .select('categoryId')
        .lean()
    : [];

  const categoryIds = [...new Set(transactions.map((t) => t.categoryId.toString()))];
  const categories = categoryIds.length
    ? await FinanceCategoryModel.find({ userId: uid, _id: { $in: categoryIds } })
        .select('name')
        .lean()
    : [];
  const placeholder = new Set(
    categories.filter((c) => isUncategorizedName(c.name)).map((c) => c._id.toString()),
  );

  // A transaction whose category was deleted is still waiting for a real one.
  const current = new Map(
    transactions.map((t) => {
      const categoryId = t.categoryId.toString();
      const known = categories.some((c) => c._id.toString() === categoryId);
      return [t._id.toString(), !known || placeholder.has(categoryId)] as const;
    }),
  );

  const done = resolvedNotificationIds(
    reminders.map((n) => ({ id: n._id.toString(), entityId: n.entityId })),
    current,
  );
  if (done.length > 0) await NotificationModel.deleteMany({ userId: uid, _id: { $in: done } });
}
