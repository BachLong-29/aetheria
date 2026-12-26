'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';

import { narrowerThan, useMediaQuery } from '@/hooks/useMediaQuery';
import { cn } from '@/libs/utils';
import { TabIcon } from '@/components/ui/TabIcon';
import { Tabs } from '@/components/ui/Tabs';
import { useUIStore } from '@/stores/ui.store';

import { Link } from '@/i18n/navigation';
import { ScheduleDisplayMenu } from './ScheduleDisplayMenu';
import { useScheduleState, type ScheduleSubTab } from '../../hooks/useScheduleState';
import type { CenterTab } from '../../types';
import { PlannerView } from './PlannerView';
import { ScheduleDayViewPanel } from './ScheduleDayViewPanel';
import { WeekDayStrip } from './WeekDayStrip';
import { WeekView } from './WeekView';
import { monthGrid, shiftMonth } from './planner-grid';
import { dayLoad, shiftDay, weekDaysOf } from './week-strip';
import { useProfile } from '@/features/profile/hooks/useProfile';
import { usePlannedWeeks } from '@/features/plan-week/hooks/useWeekPlanned';
import { useCalendar } from '@/features/schedule/hooks/useCalendar';
import { toLocalDate, todayISO } from '@/features/tasks/utils/date.utils';

/** A one-shot request to switch the schedule sub-tab; `nonce` re-triggers even for a repeat target. */
export interface ScheduleSubTabRequest {
  tab: ScheduleSubTab;
  nonce: number;
}

interface ScheduleViewProps {
  onNavigateTab?: (tab: CenterTab) => void;
  subTabRequest?: ScheduleSubTabRequest | null;
  /** Told when everything the panel shows has landed, so the frame around it can appear. */
  onEntered?: (entered: boolean) => void;
  /** Keep what is inside hidden even once it is ready: the frame around it is not showing yet. */
  hold?: boolean;
}

/** Sub-tabs on offer. `month` is the planner: a calendar over the picked day's list. */
const SUB_TABS = ['day', 'week', 'month'] as const;

/** Line icons for the sub-tabs: columns, a calendar week, a checklist. */
const SUB_TAB_ICONS = {
  day: 'M4 4h16v16H4z M8 8v8 M12 8v5 M16 8v3',
  week: 'M4 6h16v14H4z M4 10h16 M8 3v4 M16 3v4',
  month: 'M9 6h11 M9 12h11 M9 18h11 M4 6h1 M4 12h1 M4 18h1',
};

export function ScheduleView({
  onNavigateTab,
  subTabRequest,
  onEntered,
  hold = false,
}: ScheduleViewProps) {
  const tDash = useTranslations('dashboard');
  const tShare = useTranslations('share');
  const {
    tab,
    dayDate,
    weekStart,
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
  const narrow = useMediaQuery(narrowerThan(767));
  // Where the day panel's "+ New" lands on a narrow screen: this row, beside the filters.
  useEffect(() => {
    // Narrow screens keep only the day panel; its strip also offers the month.
    if (narrow && (tab === 'week' || tab === 'month')) setTab('day');
  }, [narrow, tab, setTab]);

  function changeDay(d: string) {
    setDayDate(d);
    setWeekStart(getMonday(d));
    setMonth(new Date(d).getMonth());
  }

  // Set by the day panel when its list is read downward; the strip folds with its progress block.
  const [stripFolded, setStripFolded] = useState(false);
  const { weeks: plannedWeeks } = usePlannedWeeks();
  const [stripMode, setStripMode] = useState<'week' | 'month'>('week');
  const stripDays = weekDaysOf(weekStart);
  // The month grid is padded with the neighbouring months' days; the week always sits inside it.
  const monthWeeks = stripMode === 'month' ? monthGrid(dayDate) : null;
  const { data: stripItems = [], isSuccess: calendarLoaded } = useCalendar(
    monthWeeks?.[0]?.[0] ?? stripDays[0] ?? weekStart,
    monthWeeks?.at(-1)?.[6] ?? stripDays[6] ?? weekStart,
    narrow,
  );
  const { data: profile } = useProfile();

  // The bar, the week strip and the progress block come in together, and only once everything
  // they show has landed (the week's dots, the day's counts, the capacity). Played earlier they
  // would arrive half-empty and fill in unannounced. A request that never lands gives way after
  // eight seconds.
  const [dayReady, setDayReady] = useState(false);
  const [gaveUp, setGaveUp] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setGaveUp(true), 8000);
    return () => clearTimeout(timer);
  }, []);
  // The day panel is the only one that reports ready, so only the day tab waits on it.
  const dayTab = tab === 'day';
  const ready = gaveUp || (!!profile && (!dayTab || (dayReady && (!narrow || calendarLoaded))));
  // Once in, it stays in: moving to another week asks the calendar for new data, which must not
  // take the bar, strip and list away and play their entrance again.
  const [latched, setLatched] = useState(false);
  if (ready && !latched) setLatched(true);
  const entered = latched || ready;
  useEffect(() => {
    onEntered?.(entered);
  }, [entered, onEntered]);
  const show = entered && !hold;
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
  const stripRange =
    stripMode === 'month'
      ? new Date(
          Number(dayDate.slice(0, 4)),
          Number(dayDate.slice(5, 7)) - 1,
          1,
        ).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
      : `${fmtShort(stripDays[0] ?? weekStart)} – ${fmtShort(stripDays[6] ?? weekStart)}, ${(stripDays[6] ?? weekStart).slice(0, 4)}`;

  useEffect(() => {
    if (!pendingNav) return;
    if (pendingNav.year !== undefined) setYear(pendingNav.year);
    setTab(pendingNav.tab);
    if (pendingNav.dayDate) setDayDate(pendingNav.dayDate);
    if (pendingNav.weekStart) setWeekStart(pendingNav.weekStart);
    if (pendingNav.month !== undefined) {
      setMonth(pendingNav.month);
      // The planner is driven by a day, not by a month.
      if (pendingNav.tab === 'month' && !pendingNav.dayDate) {
        const first = new Date(pendingNav.year ?? new Date().getFullYear(), pendingNav.month, 1);
        setDayDate(toLocalDate(first));
      }
    }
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

  function handleWeekNavigateDay(date: string) {
    setDayDate(date);
    setTab('day');
  }

  return (
    <div className={outerWrap}>
      {/* Sub-tab bar + display toggles */}
      <div className={cn(controlBar, show ? 'enter-up enter-i-2' : 'opacity-0')}>
        {/* Narrow screens have no Day/Week switch, so the panel's title takes its place here. */}
        <span className={narrowTitle}>{tDash('schedule.title')}</span>
        {/* Pulled over the bar's padding so the underline sits on its bottom border. */}
        <Tabs
          className="-my-2 shrink-0 border-b-0 max-md:hidden"
          activeKey={tab}
          onChange={(key) => setTab(key as (typeof SUB_TABS)[number])}
          tabs={SUB_TABS.map((t) => ({
            key: t,
            icon: <TabIcon path={SUB_TAB_ICONS[t]} />,
            label: t === 'month' ? tDash('planner.tab') : t,
          }))}
        />

        <div className={rightControls}>
          {/* Below sm the labelled buttons cannot share a row with the sub-tabs, and a second row
              comes straight out of the day list. Share and the filters go behind one button that
              opens a sheet. */}
          <div className="flex items-center gap-1.5 sm:hidden">
            <ScheduleDisplayMenu
              display={display}
              setDisplay={setDisplay}
              onShare={openShareAgenda}
            />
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
      </div>

      {/* Content */}
      <div className={contentArea}>
        {tab === 'day' && narrow && (
          <WeekDayStrip
            entered={show}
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
            mode={stripMode}
            plannedWeeks={plannedWeeks}
            onModeChange={setStripMode}
            onShiftMonth={(delta) => changeDay(shiftMonth(dayDate, delta))}
          />
        )}
        {tab === 'day' && (
          <ScheduleDayViewPanel
            entered={show}
            onReady={setDayReady}
            date={dayDate}
            onDateChange={changeDay}
            load={narrow ? load : undefined}
            showEvents={narrow && display.showEvents}
            onFoldChange={narrow ? setStripFolded : undefined}
            showTasks={display.showTasks}
            showQuests={display.showQuests}
            showHabits={display.showHabits}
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
          <PlannerView date={dayDate} display={display} onDateChange={changeDay} />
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

const filterAlert =
  'px-2 py-1 text-[10px] font-bold tracking-[0.08em] uppercase font-[var(--font-title)] rounded border border-[var(--warning)] bg-[var(--warning)]/10 text-[var(--warning)] cursor-pointer transition-all hover:bg-[var(--warning)]/20';

const toggleBtnActive =
  'text-[var(--gold)] border-[oklch(0.74_0.17_85_/_0.4)] bg-[oklch(0.74_0.17_85_/_0.06)]';

const contentArea = 'flex-1 min-h-0 overflow-hidden flex flex-col';

const taskLogBtn =
  'px-2 py-1 text-[10px] font-bold tracking-[0.08em] uppercase font-[var(--font-title)] rounded border border-[oklch(0.66_0.22_295_/_0.4)] bg-[oklch(0.66_0.22_295_/_0.06)] text-[var(--violet)] no-underline transition-all hover:bg-[oklch(0.66_0.22_295_/_0.14)] hover:border-[oklch(0.66_0.22_295_/_0.65)]';
