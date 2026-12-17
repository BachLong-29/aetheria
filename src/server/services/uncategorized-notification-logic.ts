/** The category the bank webhook files a transaction under when no keyword matched. */
export const UNCATEGORIZED_NAME = 'Chưa phân loại';

/** Whether a category name is the "uncategorized" placeholder (same rule the clients use). */
export const isUncategorizedName = (name: string): boolean =>
  name.trim().normalize('NFC').toLowerCase() === UNCATEGORIZED_NAME.normalize('NFC').toLowerCase();

/** The notification type this reminder uses. */
export const UNCATEGORIZED_TX_TYPE = 'uncategorized-tx' as const;

const MESSAGE_MAX = 500;
const OBJECT_ID = /^[a-f\d]{24}$/i;

interface UncategorizedInput {
  transactionId: string;
  type: 'income' | 'expense';
  amount: number;
  note?: string;
}

/** At most `max` UTF-16 units, without leaving half of a surrogate pair (an emoji) at the cut. */
function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return /[\uD800-\uDBFF]$/.test(cut) ? cut.slice(0, -1) : cut;
}

/** Fields of the reminder for one bank transaction that landed without a category. */
export function buildUncategorizedNotification(input: UncategorizedInput) {
  const sign = input.type === 'income' ? '+' : '-';
  const note = input.note?.trim();
  const amount = `${sign}${input.amount.toLocaleString('vi-VN')}₫`;
  const message = note ? `${amount} · ${note}` : amount;

  return {
    type: UNCATEGORIZED_TX_TYPE,
    title: 'Uncategorized transaction',
    // A bank note can be as long as the bank allows; the field is capped.
    message: truncate(message, MESSAGE_MAX),
    entityId: input.transactionId,
    dedupeKey: `${UNCATEGORIZED_TX_TYPE}:${input.transactionId}`,
  };
}

/**
 * Which reminders are done with. `current` maps a transaction id to whether it is still
 * uncategorized; a transaction missing from it no longer exists. A reminder with no usable
 * transaction id can never resolve on its own, so it goes too.
 */
export function resolvedNotificationIds(
  notifications: ReadonlyArray<{ id: string; entityId?: string }>,
  current: ReadonlyMap<string, boolean>,
): string[] {
  return notifications
    .filter((n) => !n.entityId || !OBJECT_ID.test(n.entityId) || current.get(n.entityId) !== true)
    .map((n) => n.id);
}
