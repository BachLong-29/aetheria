import type { Metadata } from 'next';

import { PlanWeekPage } from '@/features/plan-week/components/PlanWeekPage';

export const metadata: Metadata = { title: 'Plan your week' };

/** `?week=YYYY-MM-DD` opens the tour on the week holding that day; no param opens the default week. */
export default async function Page({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const { week } = await searchParams;
  const initialWeek = week && /^\d{4}-\d{2}-\d{2}$/.test(week) ? week : undefined;
  return <PlanWeekPage initialWeek={initialWeek} />;
}
