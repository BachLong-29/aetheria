'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';

import { Icon } from '@/components/common/Icon';
import { cn } from '@/libs/utils';

import type { CalendarItem } from '@/types';

import { monthGrid } from './planner-grid';
import { dayDots, dayLabel, weekDaysOf } from './week-strip';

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
  /** Jump back to today; offered only while another day is picked. */
  onToday: () => void;
  /** The list below is being read downward: the chips fold away and the row names the day. */
  folded?: boolean;
  /** The week's data has landed: the strip plays its entrance now, and stays hidden until then. */
  entered?: boolean;
  /** Folded arrows step one day, since the row names a day rather than a week. */
  onShiftDay: (delta: -1 | 1) => void;
  /** `month` swaps the seven chips for the whole month's grid, and the arrows step months. */
  mode: 'week' | 'month';
  /** Mondays of the weeks marked as planned in Plan week. A check by the range and a flag on the days show it. */
  plannedWeeks?: readonly string[];
  onModeChange: (mode: 'week' | 'month') => void;
  onShiftMonth: (delta: -1 | 1) => void;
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
  onToday,
  folded = false,
  entered = true,
  onShiftDay,
  mode,
  plannedWeeks = [],
  onModeChange,
  onShiftMonth,
}: Props) {
  const t = useTranslations('dashboard');
  const tPlan = useTranslations('planWeek');
  const days = weekDaysOf(weekStart);
  const month = mode === 'month';
  // Switching week and month changes how tall the chips are; the height follows the content so
  // the list below slides rather than jumps. The first render stays on `auto`.
  const bodyRef = useRef<HTMLDivElement>(null);
  const [bodyHeight, setBodyHeight] = useState<number>();
  useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    const watch = new ResizeObserver(([entry]) => {
      if (entry) setBodyHeight(entry.contentRect.height);
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const planned = plannedWeeks.includes(weekStart);
  const weeks = month ? monthGrid(selected) : [days];
  const shift = (delta: -1 | 1) =>
    folded ? onShiftDay(delta) : month ? onShiftMonth(delta) : onShiftWeek(delta);

  return (
    <div className={cn(entered ? 'enter-up enter-i-3' : 'opacity-0', 'shrink-0 px-3 pt-2')}>
      <div className="flex items-center gap-2">
        <button
          type="button"
          className={navBtn}
          onClick={() => shift(-1)}
          aria-label={folded ? 'Previous day' : month ? 'Previous month' : 'Previous week'}
        >
          <Icon icon="ArrowLeft" className="text-[20px]" />
        </button>
        <div className="flex min-w-0 flex-1 items-center justify-center gap-2">
          {/* Both labels share one cell and cross-fade, so the row never jumps in width. */}
          <span className="grid min-w-0 text-[12px] text-[var(--text-mid)]">
            <button
              type="button"
              className={cn(
                'col-start-1 row-start-1 flex items-center justify-center gap-2.5 truncate outline-none transition-opacity duration-300',
                folded && 'pointer-events-none opacity-0',
              )}
              aria-hidden={folded}
              tabIndex={folded ? -1 : 0}
              aria-expanded={month}
              aria-label={t(month ? 'planner.week' : 'planner.month')}
              onClick={() => onModeChange(month ? 'week' : 'month')}
            >
              <span className="truncate">{rangeLabel}</span>
              {planned && !month && (
                <span
                  role="img"
                  aria-label={tPlan('planned')}
                  title={tPlan('planned')}
                  className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--mint)] text-[10px] font-bold leading-none text-[var(--bg)]"
                >
                  ✓
                </span>
              )}
            </button>
            <span
              className={cn(
                'pointer-events-none col-start-1 row-start-1 truncate text-center font-semibold text-[var(--text-hi)] transition-opacity duration-300',
                !folded && 'opacity-0',
              )}
              aria-hidden={!folded}
            >
              {dayLabel(selected)}
            </span>
          </span>
          {selected !== today && (
            <button type="button" className={todayBtn} onClick={onToday}>
              {t('quests.jumpToday')}
            </button>
          )}
        </div>
        <button
          type="button"
          className={navBtn}
          onClick={() => shift(1)}
          aria-label={folded ? 'Next day' : month ? 'Next month' : 'Next week'}
        >
          <Icon icon="ArrowRight" className="text-[20px]" />
        </button>
      </div>

      {/* Folds by animating the row height from 1fr to 0fr, the same trick as the progress block. */}
      <div
        className={cn(
          'grid transition-[grid-template-rows,opacity] duration-300 ease-out',
          folded ? 'grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr]',
        )}
        aria-hidden={folded}
        inert={folded}
      >
        <div className="min-h-0 overflow-hidden pb-2 pt-2">
          <div
            style={{ height: bodyHeight }}
            className="overflow-hidden transition-[height] duration-300 ease-out motion-reduce:transition-none"
          >
            <div ref={bodyRef}>
              <div key={mode} className="strip-swap">
                {month && (
                  <div className="mb-1 grid grid-cols-7 gap-1.5" aria-hidden="true">
                    {DAY_SHORT.map((d) => (
                      <span
                        key={d}
                        className="text-center text-[9px] font-bold uppercase tracking-[0.08em] text-[var(--text-lo)] [font-family:var(--f-title)]"
                      >
                        {d}
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex flex-col gap-1.5" role="tablist" aria-label="Day">
                  {weeks.map((week) => (
                    <div key={week[0]} className="grid grid-cols-7 gap-1.5">
                      {week.map((day, i) => {
                        const on = day === selected;
                        const dots = dayDots(items, day);
                        return (
                          <button
                            key={day}
                            type="button"
                            role="tab"
                            aria-selected={on}
                            aria-current={day === today ? 'date' : undefined}
                            onClick={() => onSelect(day)}
                            className={cn(
                              chip,
                              month && 'min-h-[46px] gap-0.5',
                              month && day.slice(0, 7) !== selected.slice(0, 7) && 'opacity-35',
                              on && chipOn,
                              !on && day === today && chipToday,
                            )}
                          >
                            {month && plannedWeeks.includes(week[0] ?? '') && (
                              <span
                                aria-hidden
                                className="absolute right-1 top-0.5 text-[9px] leading-none"
                              >
                                ⚑
                              </span>
                            )}
                            {!month && (
                              <span className="text-[10px] font-bold uppercase tracking-[0.08em] [font-family:var(--f-title)]">
                                {DAY_SHORT[i]}
                              </span>
                            )}
                            <span className="text-[17px] font-bold leading-none [font-family:var(--f-title)]">
                              {Number(day.slice(8, 10))}
                            </span>
                            <span
                              className="flex h-2 items-center gap-[2px] whitespace-nowrap"
                              aria-hidden="true"
                            >
                              {Array.from({ length: dots.total }).map((_, k) => (
                                <span
                                  key={k}
                                  className={cn(
                                    'h-[3px] w-[3px] shrink-0 rounded-full',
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
                              {dots.extra > 0 && (
                                <span className="text-[9px] font-bold leading-none">
                                  +{dots.extra}
                                </span>
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const navBtn =
  'flex h-9 w-9 items-center justify-center rounded-[var(--r-sm)] text-[var(--gold)] transition-opacity active:opacity-60';
const todayBtn =
  'shrink-0 rounded-full border border-[var(--gold)] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[var(--gold)] transition-opacity active:opacity-60 [font-family:var(--f-title)]';
const chip =
  'relative flex min-h-[58px] flex-col items-center justify-center gap-1 rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--panel)] text-[var(--text-mid)] transition-colors';
// The same fill as the primary button (the "+ NEW" next to this strip), so the picked day reads
// as part of the same set of controls. Text and dots use `--on-gold-fill`, like the button's.
const chipOn =
  'border-[var(--gold-fill)] bg-gradient-to-br from-[var(--gold-fill-2)] to-[var(--gold-fill)] text-[var(--on-gold-fill)] btn-shadow-primary';
// Today, when another day is picked: a gold-tinted chip with a gold edge and gold text, so it is
// found at a glance — a hairline border was not enough to tell today from the other six.
const chipToday =
  'border-[var(--gold)] bg-[color-mix(in_oklab,var(--gold)_16%,var(--panel))] text-[var(--gold)] ring-1 ring-inset ring-[var(--gold)]';
