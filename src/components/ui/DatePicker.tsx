'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import {
  PICKER_SHEET_PANEL,
  PickerBackdrop,
  PickerSheetHeader,
  usePickerSheet,
} from './picker-sheet';
import { useTranslations } from 'next-intl';

import { Icon } from '@/components/common/Icon';
import { cn } from '@/libs/utils';

export interface DatePickerProps {
  value?: Date | null;
  onChange?: (date: Date) => void;
  /** Called when the user clears the selected date via the hover-✕ icon */
  onClear?: () => void;
  placeholder?: string;
  label?: string;
  disabled?: boolean;
  className?: string;
  /** Dates before this are shown dimmed and can't be selected */
  minDate?: Date;
  /** Dates after this are shown dimmed and can't be selected */
  maxDate?: Date;
}

function formatDate(date: Date, months: string[]): string {
  return `${months[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

function getCalendarDays(year: number, month: number) {
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const startDow = (first.getDay() + 6) % 7;

  const cells: { date: Date | null; muted: boolean }[] = [];

  for (let i = 0; i < startDow; i++) {
    const d = new Date(year, month, -startDow + i + 1);
    cells.push({ date: d, muted: true });
  }

  for (let d = 1; d <= last.getDate(); d++) {
    cells.push({ date: new Date(year, month, d), muted: false });
  }

  const remaining = 7 - (cells.length % 7 || 7);
  for (let i = 1; i <= remaining; i++) {
    cells.push({ date: new Date(year, month + 1, i), muted: true });
  }

  return cells;
}

export function DatePicker({
  value,
  onChange,
  onClear,
  placeholder,
  label,
  disabled,
  className,
  minDate,
  maxDate,
}: DatePickerProps) {
  const t = useTranslations('common');
  const asSheet = usePickerSheet();
  const today = new Date();
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const days = [
    t('datePicker.days.mon'),
    t('datePicker.days.tue'),
    t('datePicker.days.wed'),
    t('datePicker.days.thu'),
    t('datePicker.days.fri'),
    t('datePicker.days.sat'),
    t('datePicker.days.sun'),
  ];
  const months = [
    t('datePicker.months.january'),
    t('datePicker.months.february'),
    t('datePicker.months.march'),
    t('datePicker.months.april'),
    t('datePicker.months.may'),
    t('datePicker.months.june'),
    t('datePicker.months.july'),
    t('datePicker.months.august'),
    t('datePicker.months.september'),
    t('datePicker.months.october'),
    t('datePicker.months.november'),
    t('datePicker.months.december'),
  ];

  // Show ✕ when the button is hovered and a value can be cleared
  const showClear = !disabled && !!value && !!onClear && hovered;
  const [viewYear, setViewYear] = useState(value?.getFullYear() ?? today.getFullYear());
  const [viewMonth, setViewMonth] = useState(value?.getMonth() ?? today.getMonth());
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [panelPos, setPanelPos] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    if (!open) return;
    const handle = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!rootRef.current?.contains(target) && !panelRef.current?.contains(target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, [open]);

  // Panel renders in a portal (so it escapes any clipped/overflow-hidden ancestor
  // like a scrollable modal body) — track the trigger's viewport rect to anchor it
  // there, clamped so the (fixed-width) panel never overflows past the viewport
  // edge — the classic custom-dropdown bug on narrow/mobile screens.
  useLayoutEffect(() => {
    if (!open) return;

    const margin = 8;

    const updatePos = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;

      // First pass (before the panel has mounted) falls back to its known
      // CSS width/a rough height estimate; the rAF pass below re-measures
      // the real, rendered panel once it exists.
      const panelW = panelRef.current?.offsetWidth ?? 280;
      const panelH = panelRef.current?.offsetHeight ?? 0;

      let left = rect.left;
      left = Math.min(left, window.innerWidth - panelW - margin);
      left = Math.max(margin, left);

      let top = rect.bottom + 6;
      if (panelH && top + panelH > window.innerHeight - margin) {
        // Not enough room below — flip above the trigger instead.
        top = Math.max(margin, rect.top - panelH - 6);
      }

      setPanelPos({ top, left });
    };

    updatePos();
    // Re-run after the panel has actually painted, so the vertical flip can
    // use its real height instead of the 0px fallback from the first pass.
    const raf = requestAnimationFrame(updatePos);
    window.addEventListener('scroll', updatePos, true);
    window.addEventListener('resize', updatePos);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', updatePos, true);
      window.removeEventListener('resize', updatePos);
    };
  }, [open]);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else setViewMonth((m) => m - 1);
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else setViewMonth((m) => m + 1);
  };

  const selectDate = (date: Date) => {
    onChange?.(date);
    setOpen(false);
  };

  const cells = getCalendarDays(viewYear, viewMonth);

  const isSameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  const isOutOfRange = (d: Date) =>
    (!!minDate && d < minDate && !isSameDay(d, minDate)) ||
    (!!maxDate && d > maxDate && !isSameDay(d, maxDate));

  return (
    <div ref={rootRef} className={cn('relative flex flex-col gap-1.5', className)}>
      {label && (
        <label className="[font-family:var(--f-title)] text-[11px] tracking-[0.16em] uppercase text-[var(--text-md)]">
          {label}
        </label>
      )}

      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((p) => !p)}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        className={cn(
          'h-[42px] w-full flex items-center justify-between gap-2 sm:gap-3 px-3 sm:px-4',
          'bg-[var(--bg-2)] border border-[var(--border)] rounded-[var(--r-md)]',
          'text-[11px] sm:text-[13px] text-left transition-all duration-[180ms] [transition-timing-function:var(--ease-out)]',
          'hover:border-[var(--border-hi)] hover:bg-[var(--bg-3)] focus:outline-none',
          open && 'border-[var(--gold)] shadow-[var(--sh-3),var(--sh-glow-gold)]',
          disabled && 'opacity-40 cursor-not-allowed',
        )}
      >
        <span
          className={cn(
            'min-w-0 flex-1 truncate whitespace-nowrap',
            value ? 'text-[var(--text-hi)]' : 'text-[var(--text-dim)]',
          )}
        >
          {value ? formatDate(value, months) : (placeholder ?? t('datePicker.placeholder'))}
        </span>
        <span
          className={cn(
            'shrink-0 w-5 h-5 flex items-center justify-center rounded transition-all duration-150',
            showClear
              ? 'text-[var(--rose)] text-[11px] font-bold bg-[oklch(0.72_0.18_5_/_0.12)]'
              : 'text-[var(--text-lo)]',
          )}
          onClick={(e) => {
            if (showClear) {
              e.stopPropagation();
              onClear?.();
              setHovered(false);
            }
          }}
        >
          {showClear ? <Icon icon="close" /> : <Icon icon="calendar" />}
        </span>
      </button>

      {open &&
        panelPos &&
        createPortal(
          <>
            {asSheet && <PickerBackdrop onClose={() => setOpen(false)} />}
            <div
              ref={panelRef}
              className={
                asSheet ? PICKER_SHEET_PANEL : 'fixed z-[1050] w-[280px] p-4 rounded-[var(--r-md)]'
              }
              style={
                asSheet
                  ? undefined
                  : {
                      top: panelPos.top,
                      left: panelPos.left,
                      background: 'var(--bg-2)',
                      border: '1px solid var(--gold)',
                      boxShadow: 'var(--sh-3), var(--sh-glow-gold)',
                    }
              }
            >
              {asSheet && (
                <PickerSheetHeader
                  title={label ?? placeholder ?? t('datePicker.title')}
                  onClose={() => setOpen(false)}
                />
              )}
              <div className="flex items-center justify-between mb-3">
                <button
                  type="button"
                  onClick={prevMonth}
                  className="w-6 h-6 flex items-center justify-center rounded-[var(--r-sm)] bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-md)] text-[10px] hover:text-[var(--gold)] hover:border-[var(--gold)]"
                >
                  <Icon icon="ArrowLeft" className="text-[14px]" />
                </button>
                <span className="[font-family:var(--f-title)] text-[15px] tracking-[0.08em] text-[var(--text-hi)]">
                  {months[viewMonth]} {viewYear}
                </span>
                <button
                  type="button"
                  onClick={nextMonth}
                  className="w-6 h-6 flex items-center justify-center rounded-[var(--r-sm)] bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-md)] text-[10px] hover:text-[var(--gold)] hover:border-[var(--gold)]"
                >
                  <Icon icon="ArrowRight" className="text-[14px]" />
                </button>
              </div>

              <div className="grid grid-cols-7 gap-0.5">
                {days.map((d, i) => (
                  <span
                    key={`dow-${i}`}
                    className="aspect-square flex items-center justify-center [font-family:var(--f-title)] text-[9px] tracking-[0.1em] text-[var(--text-dim)]"
                  >
                    {d}
                  </span>
                ))}

                {cells.map((cell, i) => {
                  if (!cell.date) return <span key={i} />;
                  const isToday = isSameDay(cell.date, today);
                  const isSelected = value ? isSameDay(cell.date, value) : false;
                  const outOfRange = isOutOfRange(cell.date);
                  const d = cell.date;

                  return (
                    <button
                      key={i}
                      type="button"
                      disabled={outOfRange}
                      onClick={() => !cell.muted && selectDate(d)}
                      className={cn(
                        'aspect-square flex items-center justify-center rounded-[var(--r-sm)] text-[13px]',
                        'transition-all duration-150 relative',
                        (cell.muted || outOfRange) && 'text-[var(--text-dim)] opacity-50',
                        outOfRange && 'cursor-not-allowed',
                        !cell.muted &&
                          !outOfRange &&
                          !isSelected &&
                          'text-[var(--text-md)] hover:bg-[var(--surface-3)] hover:text-[var(--text-hi)]',
                        isToday && !isSelected && 'text-[var(--gold)] font-bold',
                        isSelected &&
                          'font-bold text-[var(--on-gold-fill)] shadow-[var(--sh-glow-gold)]',
                      )}
                      style={
                        isSelected
                          ? {
                              background:
                                'linear-gradient(135deg, var(--gold-fill-2), var(--gold-fill))',
                            }
                          : undefined
                      }
                    >
                      {d.getDate()}
                      {isToday && !isSelected && (
                        <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[var(--gold)] shadow-[0_0_6px_var(--gold-glow)]" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </>,
          document.body,
        )}
    </div>
  );
}
