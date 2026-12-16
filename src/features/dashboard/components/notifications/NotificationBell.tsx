'use client';

import { useState } from 'react';

import { cn } from '@/libs/utils';
import { useUnreadNotificationCount } from '../../hooks/useNotifications';
import { NotificationPanel } from './NotificationPanel';

export function NotificationBell({ className }: { className?: string } = {}) {
  const [open, setOpen] = useState(false);
  const { data: unreadCount = 0 } = useUnreadNotificationCount();

  return (
    <>
      <button
        type="button"
        className={cn(bellBtn, open && bellBtnActive, className)}
        onClick={() => setOpen(true)}
        aria-label="Notifications"
      >
        <span className="text-[13px] leading-none">🔔</span>
        {unreadCount > 0 && <span className={badge}>{unreadCount > 9 ? '9+' : unreadCount}</span>}
      </button>

      {/* Mounted only while open, so the list is fetched when it is asked for. */}
      {open && <NotificationPanel onClose={() => setOpen(false)} />}
    </>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const bellBtn =
  'relative w-8 h-8 flex items-center justify-center rounded-[var(--r-sm)] border border-[var(--border)] text-[var(--text-mid)] hover:text-[var(--text-hi)] hover:bg-[var(--panel2)] transition-colors shrink-0 cursor-pointer outline-none focus-visible:border-[var(--gold)]';

const bellBtnActive = 'text-[var(--text-hi)] bg-[var(--panel2)] border-[oklch(0.74_0.17_85_/_0.4)]';

const badge =
  'absolute -top-[5px] -right-[5px] min-w-[16px] h-[16px] px-[3px] rounded-full bg-[var(--rose)] text-white text-[8px] font-black font-[var(--font-title)] flex items-center justify-center leading-none border border-[var(--panel)]';
