'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslations } from 'next-intl';

import { Icon } from '@/components/common/Icon';
import { cn } from '@/libs/utils';

import {
  PICKER_SHEET_PANEL,
  PickerBackdrop,
  PickerSheetHeader,
  usePickerSheet,
} from './picker-sheet';
import { HOURS, MINUTES, parseTime, withHour, withMinute } from './time-picker';

export interface TimePickerProps {
  /** `HH:MM`, or `''` for no time. */
  value: string;
  onChange: (value: string) => void;
  /** Shown when there is no time; with it, a clear button appears once a time is set. */
  placeholder?: string;
  clearable?: boolean;
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
}

const PANEL_WIDTH = 200;

/**
 * The design system's time field: a button that opens an hour column and a minute column. A
 * popover beside the button on wide screens, a bottom sheet on phones — never the browser's own
 * time control.
 */
export function TimePicker({
  value,
  onChange,
  placeholder,
  clearable,
  disabled,
  className,
  'aria-label': ariaLabel,
}: TimePickerProps) {
  const t = useTranslations('common');
  const asSheet = usePickerSheet();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const hourRef = useRef<HTMLButtonElement>(null);
  const minuteRef = useRef<HTMLButtonElement>(null);
  const parsed = parseTime(value);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!rootRef.current?.contains(target) && !panelRef.current?.contains(target)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  // The panel is portalled, so anchor it to the trigger and keep it inside the viewport.
  useLayoutEffect(() => {
    if (!open) return;
    const update = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const margin = 8;
      const left = Math.max(margin, Math.min(rect.left, window.innerWidth - PANEL_WIDTH - margin));
      const panelH = panelRef.current?.offsetHeight ?? 0;
      let top = rect.bottom + 6;
      if (panelH && top + panelH > window.innerHeight - margin) {
        top = Math.max(margin, rect.top - panelH - 6);
      }
      setPos({ top, left });
    };
    update();
    const raf = requestAnimationFrame(update);
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
    };
  }, [open]);

  // Bring the chosen hour and minute into view each time the panel opens.
  useEffect(() => {
    if (!open) return;
    hourRef.current?.scrollIntoView({ block: 'center' });
    minuteRef.current?.scrollIntoView({ block: 'center' });
  }, [open]);

  const cell = (selected: boolean) =>
    cn(
      'flex w-full items-center justify-center rounded-[var(--r-sm)] text-[var(--t-3)] transition-colors',
      asSheet ? 'py-3' : 'py-1.5',
      selected
        ? 'bg-[var(--surface-3)] text-[var(--gold)]'
        : 'text-[var(--text-md)] hover:bg-[var(--surface-2)] hover:text-[var(--text-hi)]',
    );

  const column = (
    items: number[],
    selected: number | undefined,
    pick: (n: number) => void,
    selectedRef: React.RefObject<HTMLButtonElement | null>,
  ) => (
    <div
      role="listbox"
      className={cn(
        'flex flex-col gap-0.5 overflow-y-auto',
        asSheet ? 'max-h-[40dvh]' : 'max-h-56',
      )}
    >
      {items.map((n) => (
        <button
          key={n}
          ref={n === selected ? selectedRef : undefined}
          type="button"
          role="option"
          aria-selected={n === selected}
          onClick={() => pick(n)}
          className={cell(n === selected)}
        >
          {String(n).padStart(2, '0')}
        </button>
      ))}
    </div>
  );

  return (
    <div ref={rootRef} className={cn('relative min-w-0', className)}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          'flex h-[42px] w-full items-center justify-between gap-3 rounded-[var(--r-md)] border border-[var(--border)]',
          'bg-[var(--bg-2)] px-4 py-[10px] text-left text-[var(--t-3)] text-[var(--text-hi)]',
          '[font-family:var(--f-body)] transition-all duration-[180ms]',
          'hover:border-[var(--border-hi)] hover:bg-[var(--bg-3)] focus:outline-none',
          open && 'border-[var(--gold)] shadow-[var(--sh-3),var(--sh-glow-gold)]',
          disabled && 'cursor-not-allowed opacity-40',
        )}
      >
        <span className={cn('truncate', !parsed && 'text-[var(--text-dim)]')}>
          {parsed ? value : (placeholder ?? '--:--')}
        </span>
        <Icon icon="🕒" className="shrink-0 text-[14px] text-[var(--text-lo)]" />
      </button>

      {open &&
        pos &&
        createPortal(
          <>
            {asSheet && <PickerBackdrop onClose={() => setOpen(false)} />}
            <div
              ref={panelRef}
              role="dialog"
              aria-label={ariaLabel ?? t('timePicker.title')}
              style={asSheet ? undefined : { top: pos.top, left: pos.left, width: PANEL_WIDTH }}
              className={
                asSheet
                  ? PICKER_SHEET_PANEL
                  : cn(
                      'fixed z-[1050] rounded-[var(--r-md)] border border-[var(--gold)] bg-[var(--bg-2)] p-2',
                      'shadow-[var(--sh-3),var(--sh-glow-gold)]',
                    )
              }
            >
              {asSheet && (
                <PickerSheetHeader
                  title={ariaLabel ?? t('timePicker.title')}
                  onClose={() => setOpen(false)}
                />
              )}
              <div className="grid min-h-0 grid-cols-2 gap-2">
                {column(HOURS, parsed?.h, (h) => onChange(withHour(value, h)), hourRef)}
                {column(MINUTES, parsed?.m, (m) => onChange(withMinute(value, m)), minuteRef)}
              </div>
              <div className="mt-2 flex justify-end gap-2">
                {clearable && parsed && (
                  <button
                    type="button"
                    onClick={() => {
                      onChange('');
                      setOpen(false);
                    }}
                    className="rounded-[var(--r-sm)] border border-[var(--border)] px-3 py-1.5 text-[12px] text-[var(--text-md)]"
                  >
                    {t('timePicker.clear')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-[var(--r-sm)] border border-[var(--gold)] px-3 py-1.5 text-[12px] text-[var(--gold)]"
                >
                  {t('timePicker.done')}
                </button>
              </div>
            </div>
          </>,
          document.body,
        )}
    </div>
  );
}
