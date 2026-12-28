import type { Metadata } from 'next';

import { DebtsPage } from '@/features/finance/components/DebtsPage';

export const metadata: Metadata = { title: 'Debts' };

export default function Page() {
  return <DebtsPage />;
}
