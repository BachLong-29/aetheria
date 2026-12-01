'use client';

import { Icon } from '@/components/common/Icon';
import { cn } from '@/libs/utils';

import type { CalendarItem } from '@/types';

import { dayDots, weekDaysOf } from './week-strip';

const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

interface Props {
  /** Monday of the week shown. */
  weekStart: string;
  /** The day the list below is showing. */
  selected: string;
  today: string;
  /** Everything on the week's calendar, for the dots under each chip. */
  items: readonly CalendarItem[];
  /** Label for the range, e.g. "Nov 30 – Dec 6, 2026". */
  rangeLabel: string;
  onSelect: (date: string) => void;
  onShiftWeek: (delta: -1 | 1) => void;
}

/**
 * Mobile replacement for the Day/Week switch: arrows and range on top, seven day chips below,
 * the picked one filled. The list under it is always that one day — the same pattern as the
 * app's Quests tab, so a week is reached by tapping a chip rather than by a second view.
 */
export function WeekDayStrip({
  weekStart,
  selected,
  today,
  items,
  rangeLabel,
  onSelect,
  onShiftWeek,
}: Props) {
  const days = weekDaysOf(weekStart);

  return (
    <div className="shrink-0 px-3 pb-2 pt-2">
      <div className="mb-2 flex items-center gap-2">
        <button
          type="button"
          className={navBtn}
          onClick={() => onShiftWeek(-1)}
          aria-label="Previous week"
        >
          <Icon icon="ArrowLeft" className="text-[20px]" />
        </button>
        <span className="flex-1 text-center text-[12px] text-[var(--text-mid)]">{rangeLabel}</span>
        <button
          type="button"
          className={navBtn}
          onClick={() => onShiftWeek(1)}
          aria-label="Next week"
        >
          <Icon icon="ArrowRight" className="text-[20px]" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1.5" role="tablist" aria-label="Day of the week">
        {days.map((day, i) => {
          const on = day === selected;
          const dots = dayDots(items, day);
          return (
            <button
              key={day}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => onSelect(day)}
              className={cn(chip, on && chipOn, !on && day === today && chipToday)}
            >
              <span className="text-[10px] font-bold uppercase tracking-[0.08em] [font-family:var(--f-title)]">
                {DAY_SHORT[i]}
              </span>
              <span className="text-[17px] font-bold leading-none [font-family:var(--f-title)]">
                {Number(day.slice(8, 10))}
              </span>
              <span className="flex h-1 gap-0.5" aria-hidden="true">
                {Array.from({ length: dots.total }).map((_, k) => (
                  <span
                    key={k}
                    className={cn(
                      'h-1 w-1 rounded-full',
                      k < dots.done
                        ? on
                          ? 'bg-[var(--on-gold-fill)]'
                          : 'bg-[var(--mint)]'
                        : on
                          ? 'bg-[var(--on-gold-fill)] opacity-30'
                          : 'bg-[var(--border-hi)]',
                    )}
                  />
                ))}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const navBtn =
  'flex h-9 w-9 items-center justify-center rounded-[var(--r-sm)] text-[var(--gold)] transition-opacity active:opacity-60';
const chip =
  'flex min-h-[58px] flex-col items-center justify-center gap-1 rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--panel)] text-[var(--text-mid)] transition-colors';
// The same fill as the primary button (the "+ NEW" next to this strip), so the picked day reads
// as part of the same set of controls. Text and dots use `--on-gold-fill`, like the button's.
const chipOn =
  'border-[var(--gold-fill)] bg-gradient-to-br from-[var(--gold-fill-2)] to-[var(--gold-fill)] text-[var(--on-gold-fill)] btn-shadow-primary';
const chipToday = 'border-[oklch(0.74_0.17_85_/_0.55)] text-[var(--gold)]';
