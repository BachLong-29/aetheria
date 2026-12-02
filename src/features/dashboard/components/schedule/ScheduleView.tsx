'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';

import { useMediaQuery } from '@/hooks/useMediaQuery';
import { cn } from '@/libs/utils';
import { useUIStore } from '@/stores/ui.store';

import { Link } from '@/i18n/navigation';
import { ScheduleDisplayMenu } from './ScheduleDisplayMenu';
import { useScheduleState, type ScheduleSubTab } from '../../hooks/useScheduleState';
import type { CenterTab, Quest } from '../../types';
import { MonthView } from './MonthView';
import { ScheduleDayViewPanel } from './ScheduleDayViewPanel';
import { WeekDayStrip } from './WeekDayStrip';
import { WeekView } from './WeekView';
import { dayLoad, shiftDay, weekDaysOf } from './week-strip';
import { useProfile } from '@/features/profile/hooks/useProfile';
import { useCalendar } from '@/features/schedule/hooks/useCalendar';
import { todayISO } from '@/features/tasks/utils/date.utils';

/** A one-shot request to switch the schedule sub-tab; `nonce` re-triggers even for a repeat target. */
export interface ScheduleSubTabRequest {
  tab: ScheduleSubTab;
  nonce: number;
}

interface ScheduleViewProps {
  onAddQuest?: (quest: Quest) => void;
  onNavigateTab?: (tab: CenterTab) => void;
  subTabRequest?: ScheduleSubTabRequest | null;
}

/**
 * Sub-tabs on offer. Month is parked for now — put `'month'` back here and the
 * view, its state and its navigation all light up again; nothing else was
 * removed.
 */
const SUB_TABS = ['day', 'week'] as const;

export function ScheduleView({ onAddQuest, onNavigateTab, subTabRequest }: ScheduleViewProps) {
  const tDash = useTranslations('dashboard');
  const tShare = useTranslations('share');
  const {
    tab,
    year,
    dayDate,
    weekStart,
    month,
    display,
    setTab,
    setYear,
    setDayDate,
    setWeekStart,
    setMonth,
    setDisplay,
    getMonday,
  } = useScheduleState();

  // Apply a one-shot navigation intent (e.g. from clicking a notification)
  // whenever it's set — works whether ScheduleView is already mounted or was
  // just mounted by a tab switch, unlike a mount-only localStorage read.
  const openShareAgenda = useUIStore((s) => s.openShareAgenda);
  const pendingNav = useUIStore((s) => s.pendingScheduleNav);
  const setPendingNav = useUIStore((s) => s.setPendingScheduleNav);
  // Below `md` there is no Day/Week switch: a strip of seven days picks the day, and the day
  // panel is always what shows — like the app's Quests tab. Wide screens keep both views.
  const narrow = useMediaQuery('(max-width: 767px)');
  // Where the day panel's "+ New" lands on a narrow screen: this row, beside the filters.
  const [newSlot, setNewSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (narrow && tab !== 'day') setTab('day');
  }, [narrow, tab, setTab]);

  function changeDay(d: string) {
    setDayDate(d);
    setWeekStart(getMonday(d));
    setMonth(new Date(d).getMonth());
  }

  // Set by the day panel when its list is read downward; the strip folds with its progress block.
  const [stripFolded, setStripFolded] = useState(false);
  const stripDays = weekDaysOf(weekStart);
  const { data: stripItems = [] } = useCalendar(
    stripDays[0] ?? weekStart,
    stripDays[6] ?? weekStart,
    narrow,
  );
  const { data: profile } = useProfile();
  const load = dayLoad(stripItems, dayDate, profile?.settings.dailyCapacityMinutes ?? 600, {
    tasks: display.showTasks,
    quests: display.showQuests,
    habits: display.showHabits,
    events: display.showEvents,
  });
  const fmtShort = (d: string) =>
    new Date(
      Number(d.slice(0, 4)),
      Number(d.slice(5, 7)) - 1,
      Number(d.slice(8, 10)),
    ).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const stripRange = `${fmtShort(stripDays[0] ?? weekStart)} – ${fmtShort(stripDays[6] ?? weekStart)}, ${(stripDays[6] ?? weekStart).slice(0, 4)}`;

  const monthHidden = !(SUB_TABS as readonly ScheduleSubTab[]).includes('month');
  useEffect(() => {
    if (monthHidden && tab === 'month') setTab('day');
  }, [monthHidden, tab, setTab]);

  useEffect(() => {
    if (!pendingNav) return;
    if (pendingNav.year !== undefined) setYear(pendingNav.year);
    setTab(pendingNav.tab);
    if (pendingNav.dayDate) setDayDate(pendingNav.dayDate);
    if (pendingNav.weekStart) setWeekStart(pendingNav.weekStart);
    if (pendingNav.month !== undefined) setMonth(pendingNav.month);
    setPendingNav(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingNav]);

  // Apply an external sub-tab request (e.g. WeekPeek's "open week view" shortcut).
  useEffect(() => {
    if (subTabRequest) setTab(subTabRequest.tab);
    // Keyed on nonce so a repeat request to the same tab still fires after a manual switch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subTabRequest?.nonce]);

  // Three switches that hide content, and no other sign they are off — a view
  // that silently drops half the week reads as lost data, not as a filter.
  const hiddenCount = [
    display.showTasks,
    display.showQuests,
    display.showHabits,
    display.showEvents,
  ].filter((on) => !on).length;

  function handleNavigateDay(date: string) {
    setDayDate(date);
    setTab('day');
  }

  function handleWeekNavigateDay(date: string) {
    setDayDate(date);
    setTab('day');
  }

  return (
    <div className={outerWrap}>
      {/* Sub-tab bar + display toggles */}
      <div className={controlBar}>
        {/* Narrow screens have no Day/Week switch, so the panel's title takes its place here. */}
        <span className={narrowTitle}>{tDash('schedule.title')}</span>
        <div className={cn(subTabGroup, 'max-md:hidden')}>
          {SUB_TABS.map((t) => (
            <button
              key={t}
              type="button"
              className={cn(subTab, tab === t && subTabActive)}
              onClick={() => setTab(t)}
            >
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>

        <div className={rightControls}>
          {/* Below sm the five labelled buttons cannot share a row with the
              sub-tabs, and a second row comes straight out of the day list.
              Only the three filters collapse — they are a set, and the control
              still shows which of them are off. The two single actions stay
              out here, one tap each. */}
          <div className="flex items-center gap-1.5 sm:hidden">
            <button
              type="button"
              className={compactBtn}
              onClick={openShareAgenda}
              title={tShare('title')}
              aria-label={tShare('title')}
            >
              ⇪
            </button>
            <Link
              href="/tasks"
              className={cn(compactBtn, compactBtnQuestLog)}
              title={tDash('scheduleView.openQuestLog')}
              aria-label={tDash('scheduleView.openQuestLog')}
            >
              ❖
            </Link>
            {/* Last, because it is the only one that opens something rather
                than doing something. */}
            <ScheduleDisplayMenu display={display} setDisplay={setDisplay} />
          </div>

          {/* Sits before the display toggles so it never splits that pair. */}
          <button
            type="button"
            className={cn(toggleBtn, 'hidden sm:inline-block')}
            onClick={openShareAgenda}
            title={tShare('title')}
            aria-label={tShare('title')}
          >
            ⇪ {tShare('short')}
          </button>
          <button
            type="button"
            className={cn(
              toggleBtn,
              'hidden sm:inline-block',
              display.showTasks && toggleBtnActive,
            )}
            onClick={() => setDisplay({ showTasks: !display.showTasks })}
            // A switch, not a link: screen readers should say whether it is on.
            aria-pressed={display.showTasks}
            title={tDash('scheduleView.toggleTasks')}
          >
            📋 {tDash('scheduleView.tasks')}
          </button>
          <button
            type="button"
            className={cn(
              toggleBtn,
              'hidden sm:inline-block',
              display.showQuests && toggleBtnActive,
            )}
            onClick={() => setDisplay({ showQuests: !display.showQuests })}
            // A switch, not a link: screen readers should say whether it is on.
            aria-pressed={display.showQuests}
            title={tDash('scheduleView.toggleQuests')}
          >
            ⚡ {tDash('scheduleView.quests')}
          </button>
          <button
            type="button"
            className={cn(
              toggleBtn,
              'hidden sm:inline-block',
              display.showHabits && toggleBtnActive,
            )}
            onClick={() => setDisplay({ showHabits: !display.showHabits })}
            // A switch, not a link: screen readers should say whether it is on.
            aria-pressed={display.showHabits}
            title={tDash('scheduleView.toggleHabits')}
          >
            ✦ {tDash('scheduleView.habits')}
          </button>
          <button
            type="button"
            className={cn(
              toggleBtn,
              'hidden sm:inline-block',
              display.showEvents && toggleBtnActive,
            )}
            onClick={() => setDisplay({ showEvents: !display.showEvents })}
            // A switch, not a link: screen readers should say whether it is on.
            aria-pressed={display.showEvents}
            title={tDash('scheduleView.toggleEvents')}
          >
            📅 {tDash('scheduleView.events')}
          </button>

          {hiddenCount > 0 && (
            <button
              type="button"
              className={cn(filterAlert, 'hidden sm:inline-block')}
              title={tDash('scheduleView.filtered')}
              onClick={() =>
                setDisplay({
                  showTasks: true,
                  showQuests: true,
                  showHabits: true,
                  showEvents: true,
                })
              }
            >
              ⚠ {tDash('scheduleView.showAll')} ({hiddenCount})
            </button>
          )}

          <Link
            href="/tasks"
            className={cn(taskLogBtn, 'hidden sm:inline-block')}
            title={tDash('scheduleView.openQuestLog')}
            aria-label={tDash('scheduleView.openQuestLog')}
          >
            ❖ {tDash('questLog')}
          </Link>
        </div>
        {/* Filled by the day panel below `md` (a portal); empty and hidden above. */}
        {/* The same 32px as the icon buttons beside it, and a soft glow: the default primary
            button is taller and its halo reads as a smudge in a row of flat controls. */}
        <div
          ref={setNewSlot}
          className="shrink-0 md:hidden [&>div>button:first-child]:h-8 [&>div>button:first-child]:px-3 [&>div>button:first-child]:shadow-[0_0_8px_var(--gold-glow)]"
        />
      </div>

      {/* Content */}
      <div className={contentArea}>
        {tab === 'day' && narrow && (
          <WeekDayStrip
            weekStart={weekStart}
            selected={dayDate}
            today={todayISO()}
            items={stripItems}
            rangeLabel={stripRange}
            onSelect={changeDay}
            onToday={() => changeDay(todayISO())}
            folded={stripFolded}
            onShiftDay={(delta) => changeDay(shiftDay(dayDate, delta))}
            onShiftWeek={(delta) => changeDay(shiftDay(dayDate, delta * 7))}
          />
        )}
        {tab === 'day' && (
          <ScheduleDayViewPanel
            date={dayDate}
            onDateChange={changeDay}
            newMenuTarget={narrow ? newSlot : null}
            load={narrow ? load : undefined}
            showEvents={narrow && display.showEvents}
            onFoldChange={narrow ? setStripFolded : undefined}
            showTasks={display.showTasks}
            showQuests={display.showQuests}
            showHabits={display.showHabits}
            onAddQuest={onAddQuest}
          />
        )}
        {tab === 'week' && (
          <WeekView
            weekStart={weekStart}
            display={display}
            onWeekChange={(ws) => {
              setWeekStart(ws);
              setYear(new Date(ws).getFullYear());
            }}
            onNavigateDay={handleWeekNavigateDay}
            onNavigateTab={onNavigateTab}
          />
        )}
        {tab === 'month' && (
          <MonthView
            year={year}
            month={month}
            display={display}
            quests={[]}
            onMonthChange={(m, y) => {
              setMonth(m);
              setYear(y);
            }}
            onNavigateDay={handleNavigateDay}
            onNavigateTab={onNavigateTab}
          />
        )}
      </div>
    </div>
  );
}

const outerWrap = 'flex flex-col flex-1 min-h-0 overflow-hidden';

// One row at every width. Wrapping cost a second row on a phone, and the day
// list below is what that height came out of.
const controlBar =
  'flex items-center gap-1.5 sm:gap-2 px-2 py-2 sm:px-3 border-b max-md:border-b-0 border-[var(--border)] shrink-0 flex-nowrap';

// Same face as the "Daily Habits" panel title, so the two tabs head their panels alike.
const narrowTitle =
  'md:hidden min-w-0 flex-1 truncate [font-family:var(--f-title)] text-[12px] font-bold tracking-[0.05em] text-[var(--text-hi)]';
const subTabGroup = 'flex gap-1 shrink-0';
const subTab =
  'px-2.5 py-1 text-[10px] font-bold tracking-[0.1em] uppercase font-[var(--font-title)] rounded border border-[var(--border)] bg-[var(--panel2)] text-[var(--text-mid)] cursor-pointer transition-all hover:text-[var(--text-hi)] hover:border-[oklch(0.74_0.17_85_/_0.3)]';
const subTabActive =
  'text-[var(--gold)] border-[oklch(0.74_0.17_85_/_0.5)] bg-[oklch(0.74_0.17_85_/_0.08)] shadow-[0_0_8px_var(--gold-glow)]';

/**
 * Right-aligned while the controls fit, and a swipeable strip once they do
 * not: the last button sits half-cut against the edge, which is the cue that
 * there is more. Kept scrollable rather than collapsed into a menu so every
 * control stays one tap away.
 */
const rightControls = cn(
  // The scroll is the wide-screen safety net only; below sm the controls are
  // collapsed to two, and an overflow here would clip their menus.
  'flex items-center gap-1.5 ml-auto min-w-0 flex-nowrap max-md:shrink-0 sm:overflow-x-auto',
  '[&>*]:shrink-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
);

const toggleBtn =
  'px-2 py-1 text-[10px] font-bold tracking-[0.08em] uppercase font-[var(--font-title)] rounded border border-[var(--border)] bg-[var(--panel2)] text-[var(--text-lo)] cursor-pointer transition-all hover:text-[var(--text-mid)]';
/** Icon-only twins of the wide-screen buttons, sized for a thumb. */
const compactBtn =
  'flex h-8 w-8 items-center justify-center rounded border border-[var(--border)] bg-[var(--panel2)] text-[13px] leading-none text-[var(--text-mid)] no-underline cursor-pointer transition-colors hover:text-[var(--text-hi)]';
const compactBtnQuestLog =
  'border-[oklch(0.66_0.22_295_/_0.4)] bg-[oklch(0.66_0.22_295_/_0.06)] text-[var(--violet)]';

const filterAlert =
  'px-2 py-1 text-[10px] font-bold tracking-[0.08em] uppercase font-[var(--font-title)] rounded border border-[var(--warning)] bg-[var(--warning)]/10 text-[var(--warning)] cursor-pointer transition-all hover:bg-[var(--warning)]/20';

const toggleBtnActive =
  'text-[var(--gold)] border-[oklch(0.74_0.17_85_/_0.4)] bg-[oklch(0.74_0.17_85_/_0.06)]';

const contentArea = 'flex-1 min-h-0 overflow-hidden flex flex-col';

const taskLogBtn =
  'px-2 py-1 text-[10px] font-bold tracking-[0.08em] uppercase font-[var(--font-title)] rounded border border-[oklch(0.66_0.22_295_/_0.4)] bg-[oklch(0.66_0.22_295_/_0.06)] text-[var(--violet)] no-underline transition-all hover:bg-[oklch(0.66_0.22_295_/_0.14)] hover:border-[oklch(0.66_0.22_295_/_0.65)]';
