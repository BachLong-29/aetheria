'use client';

import { Button } from '@/components/ui/Button';
import { Modal, ModalHead } from '@/components/ui/Modal';
import { useRouter } from '@/i18n/navigation';
import { cn } from '@/libs/utils';
import { useEditTransactionStore } from '@/stores/edit-transaction.store';
import { useUIStore } from '@/stores/ui.store';
import { toLocalDate } from '@/features/tasks/utils/date.utils';
import {
  useNotifications,
  useUnreadNotificationCount,
  type Notification,
} from '../../hooks/useNotifications';
import {
  useClearNotifications,
  useDeleteNotification,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
} from '../../hooks/useNotificationActions';

const CLICKABLE_TYPES = new Set<Notification['type']>([
  'planning',
  'monthly-plan',
  'system',
  'deadline',
  'overload',
  'conflict',
  'cash-log',
  'uncategorized-tx',
]);

const TYPE_ICON: Record<string, string> = {
  planning: '📋',
  'monthly-plan': '🗓',
  reminder: '⏰',
  system: '⚙️',
  reward: '🏆',
  deadline: '⚠',
  overload: '🔥',
  conflict: '✕',
  // Matches the glyph baked into the title server-side, so the stripper below
  // removes it there rather than showing it twice.
  'cash-log': '💵',
  'uncategorized-tx': '❔',
};

// Titles are authored server-side with a leading/trailing icon glyph baked in
// (e.g. "⚠ Đến hạn: ...", "Plan Your Week 📋") — but the panel already shows
// that same glyph via TYPE_ICON, so leaving it in the title doubles it up
// visually. Strip it if (and only if) it matches one of TYPE_ICON's own
// values, so this can never go out of sync with what's actually shown.
// Split on the variation-selector code point (rather than a regex literal
// containing it directly, which is easy to mis-paste as an invisible char).
const VARIATION_SELECTOR_16 = String.fromCharCode(0xfe0f);
const ICON_GLYPHS = [
  ...new Set(Object.values(TYPE_ICON).map((g) => g.split(VARIATION_SELECTOR_16).join(''))),
]
  .join('')
  .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const EDGE_ICON_REGEX = new RegExp(
  `^[${ICON_GLYPHS}]\\uFE0F?\\s+|\\s+[${ICON_GLYPHS}]\\uFE0F?$`,
  'gu',
);

function cleanTitle(title: string): string {
  return title.replace(EDGE_ICON_REGEX, '').trim();
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

interface NotificationPanelProps {
  onClose: () => void;
}

export function NotificationPanel({ onClose }: NotificationPanelProps) {
  const router = useRouter();
  const editTransaction = useEditTransactionStore((s) => s.open);
  const setPendingRestoreTaskId = useUIStore((s) => s.setPendingRestoreTaskId);
  const setPendingScheduleNav = useUIStore((s) => s.setPendingScheduleNav);
  const { data: notifications = [], isLoading } = useNotifications();
  const { data: unreadCount = 0 } = useUnreadNotificationCount();
  const { mutate: markRead } = useMarkNotificationRead();
  const { mutate: markAllRead, isPending: markingAll } = useMarkAllNotificationsRead();
  const { mutate: dismiss } = useDeleteNotification();
  const { mutate: clearAll, isPending: clearing } = useClearNotifications();

  const handleItemClick = (n: Notification) => {
    if (!n.isRead) markRead(n._id);

    // "Quest Failed" notification — open edit modal for the failed task
    if (n.type === 'system') {
      if (n.entityId) {
        setPendingRestoreTaskId(n.entityId);
      }
      onClose();
      return;
    }

    if (n.type === 'planning') {
      // The Sunday reminder opens the planning tour, which picks the week itself.
      onClose();
      router.push('/plan-week');
      return;
    }

    if (n.type === 'monthly-plan') {
      const now = new Date();
      const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
      setPendingScheduleNav({
        tab: 'month',
        month: nextMonth.getMonth(),
        year: nextMonth.getFullYear(),
      });
      onClose();
      router.push('/dashboard?tab=schedule');
      return;
    }

    // The cash reminder is about money, not the schedule — send them where
    // the transaction gets written.
    if (n.type === 'cash-log') {
      onClose();
      router.push('/finance');
      return;
    }

    // A bank transaction waiting for a category: open it for editing, right here.
    if (n.type === 'uncategorized-tx') {
      onClose();
      if (n.entityId) editTransaction(n.entityId);
      else router.push('/finance/transactions');
      return;
    }

    // Deadline/overload/conflict — jump to today's day view where the user
    // can see and resolve the underlying schedule issue.
    if (n.type === 'deadline' || n.type === 'overload' || n.type === 'conflict') {
      const today = toLocalDate(new Date());
      setPendingScheduleNav({ tab: 'day', dayDate: today, year: new Date(today).getFullYear() });
      onClose();
      router.push('/dashboard?tab=schedule');
    }
  };

  return (
    <Modal open onClose={onClose} maxWidth="480px" bottomSheet closeButton>
      <ModalHead title="Notifications" />
      <div className="flex justify-end gap-2 px-4 pt-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => markAllRead()}
          disabled={unreadCount === 0 || markingAll}
        >
          Mark all read
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => clearAll()}
          disabled={notifications.length === 0 || clearing}
        >
          Clear all
        </Button>
      </div>

      {/* List */}
      <div className={list}>
        {isLoading && <div className={emptyState}>Loading…</div>}
        {!isLoading && notifications.length === 0 && (
          <div className={emptyState}>No notifications</div>
        )}
        {notifications.map((n) => (
          <div
            key={n._id}
            className={cn(
              item,
              !n.isRead && itemUnread,
              CLICKABLE_TYPES.has(n.type) && itemClickable,
            )}
            onClick={() => handleItemClick(n)}
          >
            <span className={itemIcon}>{TYPE_ICON[n.type] ?? '🔔'}</span>
            <div className={itemBody}>
              <div className={itemTitle}>{cleanTitle(n.title)}</div>
              <div className={itemMessage}>{n.message}</div>
              <div className={itemTime}>{timeAgo(n.createdAt)}</div>
            </div>
            <button
              type="button"
              className={dismissBtn}
              onClick={(e) => {
                e.stopPropagation();
                dismiss(n._id);
              }}
              aria-label="Dismiss"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </Modal>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const list =
  'relative min-h-[40dvh] max-h-[60dvh] overflow-y-auto pb-[env(safe-area-inset-bottom)]';

const emptyState =
  'flex items-center justify-center h-[40dvh] text-[12px] text-[var(--text-lo)] font-[var(--font-title)] tracking-[0.05em]';

const item =
  'flex items-start gap-3 px-4 py-3 cursor-pointer border-b border-[var(--border)] last:border-b-0 transition-colors duration-150 hover:bg-[var(--panel2)]';

const itemUnread = 'bg-[oklch(0.74_0.17_85_/_0.04)]';

const itemClickable =
  'hover:bg-[oklch(0.66_0.22_295_/_0.08)] [&_div:last-child]:text-[var(--violet)]';

const itemIcon = 'text-[18px] leading-none shrink-0 mt-[2px]';

const itemBody = 'flex-1 min-w-0';

const itemTitle =
  'font-[var(--font-title)] text-[11px] font-bold text-[var(--text-hi)] tracking-[0.04em] truncate';

const itemMessage = 'text-[11px] text-[var(--text-mid)] leading-[1.5] mt-[2px]';

const itemTime = 'text-[9px] text-[var(--text-lo)] tracking-[0.06em] mt-[4px]';

const dismissBtn =
  'w-5 h-5 flex items-center justify-center text-[16px] text-[var(--text-lo)] hover:text-[var(--rose)] transition-colors shrink-0 cursor-pointer leading-none mt-[-2px]';
