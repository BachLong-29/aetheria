'use client';

import { useMemo } from 'react';

import { useGoals } from '@/features/achievements/hooks/useGoals';
import { useAuthStore } from '@/features/auth/stores/auth.store';
import { shiftDay } from '@/features/dashboard/components/schedule/week-strip';
import { useGoldPrice } from '@/features/finance/hooks/useGoldPrice';
import { useProfile } from '@/features/profile/hooks/useProfile';
import { useProjects } from '@/features/projects/hooks/useProjects';
import { useCalendar } from '@/features/schedule/hooks/useCalendar';

import type { CalendarItem } from '@/types';

import { toWorldState, type WorldState } from '../utils/world-state';

const NO_ITEMS: readonly CalendarItem[] = [];

/** The week of `day` with one more on either side, so stepping a week never lands on a blank. */
function datesAround(day: string): string[] {
  const weekday = (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
  const start = shiftDay(day, -weekday - 7);
  return Array.from({ length: 21 }, (_, i) => shiftDay(start, i));
}

/**
 * The person's data in the shape the 3D world reads, with the three weeks around `day`.
 * `state` is null until everything has answered. Projects, goals and the gold price are extras:
 * when one fails the world opens without it. The profile and the schedule are what it is about.
 */
export function useWorldState(day: string): {
  state: WorldState | null;
  /** The calendar items behind `state.days`. */
  items: readonly CalendarItem[];
  failed: boolean;
  retry: () => void;
} {
  const dates = useMemo(() => datesAround(day), [day]);
  const avatar = useAuthStore((s) => s.user?.avatar);
  const profile = useProfile();
  const calendar = useCalendar(dates[0] ?? day, dates.at(-1) ?? day);
  const projects = useProjects();
  const goals = useGoals();
  const gold = useGoldPrice();

  const waiting = projects.isPending || goals.isPending || gold.isPending;
  const state = useMemo(
    () =>
      waiting || !profile.data || !calendar.data
        ? null
        : toWorldState({
            profile: profile.data.profile,
            avatar,
            items: calendar.data,
            dates,
            projects: projects.data ?? [],
            goals: goals.data ?? [],
            gold: gold.data,
          }),
    [waiting, profile.data, calendar.data, projects.data, goals.data, gold.data, avatar, dates],
  );

  return {
    state,
    items: calendar.data ?? NO_ITEMS,
    failed: (!profile.data && profile.isError) || (!calendar.data && calendar.isError),
    retry: () => {
      if (profile.isError) void profile.refetch();
      if (calendar.isError) void calendar.refetch();
    },
  };
}
