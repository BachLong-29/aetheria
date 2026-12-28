'use client';

import { useTranslations } from 'next-intl';

import { Tabs } from '@/components/ui/Tabs';
import { usePathname } from '@/i18n/navigation';

const TABS = [
  { href: '/finance', key: 'overview', match: (p: string) => p === '/finance' },
  {
    href: '/finance/wallets',
    key: 'accounts',
    match: (p: string) => p.startsWith('/finance/wallets'),
  },
  {
    href: '/finance/budget',
    key: 'budget',
    match: (p: string) => p.startsWith('/finance/budget'),
  },
  {
    href: '/finance/transactions',
    key: 'transactions',
    match: (p: string) => p.startsWith('/finance/transactions'),
  },
  {
    href: '/finance/debts',
    key: 'debts',
    match: (p: string) => p.startsWith('/finance/debts'),
  },
  {
    href: '/finance/categories',
    key: 'categories',
    match: (p: string) => p.startsWith('/finance/categories'),
  },
] as const;

export function FinanceTabs() {
  const t = useTranslations('finance.tabs');
  const pathname = usePathname();

  return (
    <Tabs
      className="shrink-0 overflow-x-auto px-4"
      activeKey={TABS.find((tab) => tab.match(pathname))?.key}
      tabs={TABS.map((tab) => ({ key: tab.key, href: tab.href, label: t(tab.key) }))}
    />
  );
}
