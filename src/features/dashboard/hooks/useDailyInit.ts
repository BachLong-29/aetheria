import { useEffect, useRef } from 'react';
import { useLocale, useTranslations } from 'next-intl';

import { usePlannedWeeks } from '@/features/plan-week/hooks/useWeekPlanned';
import { defaultPlanWeek } from '@/features/plan-week/utils/week-plan';
import { todayISO } from '@/features/tasks/utils/date.utils';

import { MONTHLY_REMINDER_KEY, QUEST_ROLLOVER_KEY, SUNDAY_REMINDER_KEY } from '../constants';
import type { PenaltyUnfinishedItem } from '../types';
import { useCreateNotification } from './useNotificationActions';
import { useRolloverQuests } from './useRolloverQuests';

interface Params {
  /** Called with yesterday's leftover quests once rollover runs, if any. */
  onQuestsRolledOver: (items: PenaltyUnfinishedItem[]) => void;
}

export function useDailyInit({ onQuestsRolledOver }: Params) {
  const t = useTranslations('dashboard.planning');
  const locale = useLocale();
  // These two are read inside effects that run once, so they go through refs like the rest.
  const tRef = useRef(t);
  const localeRef = useRef(locale);
  useEffect(() => {
    tRef.current = t;
    localeRef.current = locale;
  }, [t, locale]);

  const { mutate: rolloverQuests } = useRolloverQuests();
  const rolloverRef = useRef(rolloverQuests);
  useEffect(() => {
    rolloverRef.current = rolloverQuests;
  }, [rolloverQuests]);

  const onQuestsRolledOverRef = useRef(onQuestsRolledOver);
  useEffect(() => {
    onQuestsRolledOverRef.current = onQuestsRolledOver;
  }, [onQuestsRolledOver]);

  const { mutate: createNotification } = useCreateNotification();
  const notifyRef = useRef(createNotification);
  useEffect(() => {
    notifyRef.current = createNotification;
  }, [createNotification]);

  useEffect(() => {
    const today = new Date().toDateString();
    if (localStorage.getItem(QUEST_ROLLOVER_KEY) === today) return;
    rolloverRef.current(undefined, {
      onSuccess: (data) => {
        localStorage.setItem(QUEST_ROLLOVER_KEY, today);
        if (data.items.length > 0) onQuestsRolledOverRef.current(data.items);
      },
    });
  }, []);

  // The Sunday nudge waits for the profile, so a week already planned (maybe on another device)
  // is not nagged about.
  const { weeks: plannedWeeks, isLoaded: plannedLoaded } = usePlannedWeeks();
  const nextWeekPlanned = plannedWeeks.includes(defaultPlanWeek(todayISO()));
  const sundayFired = useRef(false);
  useEffect(() => {
    if (!plannedLoaded) return;
    if (new Date().getDay() !== 0) return;
    if (nextWeekPlanned || sundayFired.current) return;
    sundayFired.current = true;
    const today = new Date().toDateString();
    if (localStorage.getItem(SUNDAY_REMINDER_KEY) === today) return;
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);
    notifyRef.current(
      {
        type: 'planning',
        title: tRef.current('sundayTitle'),
        message: tRef.current('sundayBody'),
        expiresAt: endOfDay.toISOString(),
        dedupeKey: `planning:sunday:${today}`,
      },
      { onSuccess: () => localStorage.setItem(SUNDAY_REMINDER_KEY, today) },
    );
  }, [plannedLoaded, nextWeekPlanned]);

  useEffect(() => {
    const now = new Date();
    if (now.getDate() !== 29) return;
    const monthKey = `${now.getFullYear()}-${now.getMonth()}`;
    if (localStorage.getItem(MONTHLY_REMINDER_KEY) === monthKey) return;
    const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const nextMonthName = nextMonth.toLocaleString(localeRef.current, { month: 'long' });
    notifyRef.current(
      {
        type: 'monthly-plan',
        title: tRef.current('monthTitle', { month: nextMonthName }),
        message: tRef.current('monthBody', { month: nextMonthName }),
        dedupeKey: `monthly-plan:${monthKey}`,
      },
      { onSuccess: () => localStorage.setItem(MONTHLY_REMINDER_KEY, monthKey) },
    );
  }, []);
}
