'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { narrowerThan, useMediaQuery } from '@/hooks/useMediaQuery';

/** Below this width (Tailwind `sm`) a picker opens as a bottom sheet instead of a popover. */
const PICKER_SHEET_QUERY = narrowerThan(639);

/** True on phones and narrow windows, where pickers and selects must open as a bottom sheet. */
export function usePickerSheet(): boolean {
  return useMediaQuery(PICKER_SHEET_QUERY);
}

/**
 * Classes for a picker panel docked to the bottom of the screen: full width, top corners
 * rounded, scrolls on its own, clears the home indicator, and slides up like the app's other
 * sheets. Replaces the panel's popover positioning.
 */
export const PICKER_SHEET_PANEL =
  'fixed inset-x-0 bottom-0 z-[1050] flex max-h-[70dvh] w-full flex-col overflow-hidden ' +
  'rounded-t-[24px] border-t border-[oklch(0.74_0.17_85_/_0.25)] ' +
  'bg-[linear-gradient(180deg,var(--bg-2),var(--bg-1))] px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2 ' +
  'shadow-[0_-8px_40px_oklch(0_0_0_/_0.5)] animate-sheet-in';

/** The dimmed layer behind a picker sheet; tapping it closes the picker. */
export function PickerBackdrop({ onClose }: { onClose: () => void }) {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[1050] bg-black/60"
      onMouseDown={(e) => e.stopPropagation()}
      onClick={onClose}
    />
  );
}

/** The sheet's top: a drag handle, what is being picked, and a close button. */
export function PickerSheetHeader({ title, onClose }: { title: ReactNode; onClose: () => void }) {
  const t = useTranslations('common');
  return (
    <div className="shrink-0">
      <div className="flex justify-center pb-2 pt-1">
        <div className="h-[3px] w-10 rounded-full bg-[var(--border)]" />
      </div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="min-w-0 truncate [font-family:var(--f-title)] text-[14px] font-bold tracking-[0.06em] text-[var(--text-hi)]">
          {title}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('modal.close')}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--r-sm)] text-[13px] text-[var(--text-lo)] hover:bg-[var(--panel2)] hover:text-[var(--text-hi)]"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
