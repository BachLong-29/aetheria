import type { Metadata } from 'next';

import { PlanWeekPage } from '@/features/plan-week/components/PlanWeekPage';

export const metadata: Metadata = { title: 'Plan your week' };

export default function Page() {
  return <PlanWeekPage />;
}
