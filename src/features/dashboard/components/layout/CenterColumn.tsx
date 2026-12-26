import { memo, useEffect, useMemo, useState } from 'react';

import { useTranslations } from 'next-intl';

import { TabIcon } from '@/components/ui/TabIcon';
import { Tabs } from '@/components/ui/Tabs';
import { cn } from '@/libs/utils';

import type { CenterTab } from '../../types';
import { AnalyticsPanel } from '../analytics/AnalyticsPanel';
import { HabitPanel } from '../habits/HabitPanel';
import { ScheduleView, type ScheduleSubTabRequest } from '../schedule/ScheduleView';

interface Props {
  tab: CenterTab;
  onTabChange: (tab: CenterTab) => void;
  todayDateStr: string;
  scheduleSubTabRequest?: ScheduleSubTabRequest | null;
}

const MIN_LOADING_MS = 2000;

export const CenterColumn = memo(function CenterColumn({
  tab,
  onTabChange,
  todayDateStr,
  scheduleSubTabRequest,
}: Props) {
  const t = useTranslations('dashboard');

  const tabDefs = useMemo(
    () => [
      {
        key: 'schedule' as CenterTab,
        label: t('tabs.schedule'),
        icon: <TabIcon path="M4 6h16v14H4z M4 10h16 M8 3v4 M16 3v4" />,
      },
      {
        key: 'habits' as CenterTab,
        label: t('tabs.habits'),
        icon: (
          <TabIcon path="M4 12a8 8 0 0 1 14-5l2 2 M20 4v5h-5 M20 12a8 8 0 0 1-14 5l-2-2 M4 20v-5h5" />
        ),
      },
      {
        key: 'stats' as CenterTab,
        label: t('tabs.stats'),
        icon: <TabIcon path="M5 20V10 M12 20V4 M19 20v-7" />,
      },
    ],
    [t],
  );

  // The schedule's frame stays hidden until what is inside it has landed, then fades in.
  const [scheduleEntered, setScheduleEntered] = useState(false);
  // Back on the tab it waits for its data again, rather than showing an empty frame first.
  if (tab !== 'schedule' && scheduleEntered) setScheduleEntered(false);
  // The loading indicator runs at least this long on the first visit, so a fast load does not
  // flick it on and off, and the list does not jump in the moment it arrives.
  const [minLoadingDone, setMinLoadingDone] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setMinLoadingDone(true), MIN_LOADING_MS);
    return () => clearTimeout(timer);
  }, []);
  const scheduleShown = scheduleEntered && minLoadingDone;

  return (
    <div className={centerCol}>
      <Tabs
        className={centerTabs}
        activeKey={tab}
        onChange={(key) => onTabChange(key as CenterTab)}
        tabs={tabDefs}
      />

      {/* While the schedule's frame is held back, say what is coming. */}
      {tab === 'schedule' && !scheduleShown && (
        <div
          role="status"
          aria-live="polite"
          className="enter-fade pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-4"
        >
          <div className="flex items-center gap-2.5" aria-hidden>
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="loading-dot text-[18px] leading-none text-[var(--gold)]"
                style={{ animationDelay: `${i * 0.16}s` }}
              >
                ◆
              </span>
            ))}
          </div>
          <span className="font-[var(--f-title)] text-[12px] uppercase tracking-[0.18em] text-[var(--text-mid)]">
            {t('schedule.loading')}
          </span>
        </div>
      )}

      {tab === 'habits' && <HabitPanel todayStr={todayDateStr} />}
      {tab === 'schedule' && (
        <div
          className={cn(
            panelBase,
            panelGold,
            'flex-1 overflow-hidden min-h-0 flex flex-col',
            scheduleShown ? 'enter-fade' : 'opacity-0',
          )}
          inert={!scheduleShown}
          aria-hidden={!scheduleShown}
        >
          <div className={cornerTL} />
          <div className={cornerTR} />
          <div className={cornerBL} />
          <div className={cornerBR} />
          {/* Below `md` this title moves into ScheduleView's control row, so the panel spends one
              row on it and the buttons instead of two. */}
          <div className={cn(panelHeader, 'max-md:hidden')}>
            <span className={panelHeaderTitle}>{t('schedule.title')}</span>
            <span className={panelHeaderOrnament}>◆ ◆ ◆</span>
          </div>
          <ScheduleView
            onNavigateTab={onTabChange}
            subTabRequest={scheduleSubTabRequest}
            onEntered={setScheduleEntered}
            hold={!minLoadingDone}
          />
        </div>
      )}
      {tab === 'stats' && (
        <div className={cn(panelBase, panelViolet, 'flex-1 overflow-hidden min-h-0 flex flex-col')}>
          <div className={panelHeader}>
            <span className={panelHeaderTitle}>{t('analytics.title')}</span>
            <span className={panelHeaderOrnament}>◆ ◆ ◆</span>
          </div>
          <AnalyticsPanel />
        </div>
      )}
    </div>
  );
});

// ── Layout ────────────────────────────────────────────────────────────────────

// flex-1: on the phone layout this sits in a flex column, where without it the column ends at its
// content and the day list is cut short above an empty page. In the desktop grid it is ignored.
const centerCol = 'relative flex flex-col flex-1 gap-2.5 overflow-hidden min-h-0';
// Desktop only. On the phone layout the bottom nav already carries these same three,
// and two rows of the same choice is one row of the day list.
const centerTabs = 'hidden wide:flex shrink-0';

// ── Panel styles ──────────────────────────────────────────────────────────────

const panelBase =
  "bg-[var(--panel)] border border-[var(--border)] rounded-[var(--r)] overflow-hidden relative before:content-[''] before:absolute before:inset-0 before:pointer-events-none before:rounded-[inherit] before:[background-image:repeating-linear-gradient(0deg,transparent,transparent_28px,oklch(1_0_0_/_0.012)_28px,oklch(1_0_0_/_0.012)_29px),repeating-linear-gradient(90deg,transparent,transparent_28px,oklch(1_0_0_/_0.012)_28px,oklch(1_0_0_/_0.012)_29px)]";
const panelGold =
  'border-[oklch(0.74_0.17_85_/_0.35)] shadow-[0_0_20px_oklch(0.74_0.17_85_/_0.06),inset_0_0_20px_oklch(0.74_0.17_85_/_0.03)]';
const panelViolet =
  'border-[oklch(0.66_0.22_295_/_0.35)] shadow-[0_0_20px_oklch(0.66_0.22_295_/_0.08),inset_0_0_20px_oklch(0.66_0.22_295_/_0.03)]';

const panelHeader =
  'flex items-center gap-2 px-[14px] pt-[10px] pb-[8px] border-b border-[var(--border)]';
const panelHeaderTitle =
  'font-[var(--font-title)] text-[10px] font-bold tracking-[0.15em] text-[var(--gold)] uppercase flex-1';
const panelHeaderOrnament = 'text-[var(--gold-dim)] text-[8px] tracking-[3px] opacity-60';

// Ornament for wide screens; on a phone the brackets only crowd the header row.
const cornerBase = 'absolute max-md:hidden w-3 h-3 pointer-events-none border-[var(--gold-dim)]';
const cornerTL = cn(cornerBase, 'top-[5px] left-[5px] border-t-[1.5px] border-l-[1.5px]');
const cornerTR = cn(cornerBase, 'top-[5px] right-[5px] border-t-[1.5px] border-r-[1.5px]');
const cornerBL = cn(cornerBase, 'bottom-[5px] left-[5px] border-b-[1.5px] border-l-[1.5px]');
const cornerBR = cn(cornerBase, 'bottom-[5px] right-[5px] border-b-[1.5px] border-r-[1.5px]');
