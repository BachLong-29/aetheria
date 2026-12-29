'use client';

import { useMemo, useState } from 'react';

import { useGoals } from '@/features/achievements/hooks/useGoals';
import { useAuthStore } from '@/features/auth/stores/auth.store';
import { shiftDay } from '@/features/dashboard/components/schedule/week-strip';
import { useBudgets } from '@/features/finance/hooks/useBudgets';
import { useFinanceCategories } from '@/features/finance/hooks/useFinanceCategories';
import { useGoldAccount } from '@/features/finance/hooks/useGoldAccount';
import { useGoldPrice } from '@/features/finance/hooks/useGoldPrice';
import { useTransactions } from '@/features/finance/hooks/useTransactions';
import { useWallets } from '@/features/finance/hooks/useWallets';
import { useFinanceUIStore } from '@/features/finance/stores/finance-ui.store';
import { currentMonthKey } from '@/features/finance/utils';
import { useProfile } from '@/features/profile/hooks/useProfile';
import { useProjects } from '@/features/projects/hooks/useProjects';
import { useRewards } from '@/features/rewards/hooks/useRewards';
import { useCalendar } from '@/features/schedule/hooks/useCalendar';

import type { CalendarItem } from '@/types';

import { useAnnouncement } from './useAnnouncement';
import { withTicks, type Ticks } from '../utils/item-ticks';
import { toWorldState, type WorldState } from '../utils/world-state';
import { toWorldTreasury } from '../utils/world-treasury';

const NO_ITEMS: readonly CalendarItem[] = [];

/** The week of `day` with one more on either side, so stepping a week never lands on a blank. */
function datesAround(day: string): string[] {
  const weekday = (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
  const start = shiftDay(day, -weekday - 7);
  return Array.from({ length: 21 }, (_, i) => shiftDay(start, i));
}

/** Wallets, budgets and transactions for the Treasury; undefined until all have answered. */
function useTreasury() {
  const month = currentMonthKey();
  const wallets = useWallets();
  const budgets = useBudgets(month);
  const categories = useFinanceCategories();
  const transactions = useTransactions();
  const gold = useGoldAccount();

  const waiting = [wallets, budgets, categories, transactions, gold].some((q) => q.isPending);
  return useMemo(
    () =>
      waiting
        ? undefined
        : toWorldTreasury({
            wallets: wallets.data ?? null,
            budgets: budgets.data ?? null,
            categories: categories.data ?? null,
            transactions: transactions.data ?? null,
            goldValue:
              gold.data === null || gold.data?.totalChi === 0 ? 0 : (gold.data?.value ?? null),
            month,
          }),
    [waiting, wallets.data, budgets.data, categories.data, transactions.data, gold.data, month],
  );
}

/**
 * The person's data (with `ticks` over it) in the shape the 3D world reads, with the three weeks around `day`.
 * `state` is null until everything has answered. Projects, goals, rewards, money and the gold price are extras:
 * when one fails the world opens without it. The profile and the schedule are what it is about.
 */
export function useWorldState(
  day: string,
  ticks: Ticks,
): {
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
  const rewards = useRewards({ limit: 100 });

  const announcement = useAnnouncement();
  const treasury = useTreasury();
  const hideMoney = useFinanceUIStore((s) => s.amountsHidden);

  const waiting =
    projects.isPending ||
    goals.isPending ||
    gold.isPending ||
    rewards.isPending ||
    announcement.isPending ||
    treasury === undefined;
  // The weeks last loaded stay in use while the next ones load: the world still shows them, and what
  // is on show can be ticked.
  const [loaded, setLoaded] = useState<{ dates: string[]; items: CalendarItem[] } | null>(null);
  if (calendar.data && (loaded?.items !== calendar.data || loaded.dates !== dates)) {
    setLoaded({ dates, items: calendar.data });
  }
  const items = useMemo(() => withTicks(loaded?.items ?? NO_ITEMS, ticks), [loaded, ticks]);
  const state = useMemo(
    () =>
      waiting || !profile.data || !loaded
        ? null
        : toWorldState({
            profile: profile.data.profile,
            avatar,
            items,
            dates: loaded.dates,
            projects: projects.data ?? [],
            goals: goals.data ?? [],
            gold: gold.data,
            rewards: rewards.data?.items ?? null,
            treasury,
            announcement: announcement.data ?? null,
            hideMoney,
          }),
    [
      waiting,
      profile.data,
      loaded,
      items,
      projects.data,
      goals.data,
      gold.data,
      rewards.data,
      treasury,
      announcement.data,
      hideMoney,
      avatar,
    ],
  );

  return {
    state,
    items,
    failed: (!profile.data && profile.isError) || (!calendar.data && calendar.isError),
    retry: () => {
      if (profile.isError) void profile.refetch();
      if (calendar.isError) void calendar.refetch();
    },
  };
}
