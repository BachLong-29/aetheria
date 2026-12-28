import type { Budget, FinanceCategory, TaskColor, Transaction, Wallet, WalletType } from '@/types';

import { toWorldArt, type WorldArt } from './world-art';

/** What was asked for but could not be loaded: shown as such, never as "none". */
export type TreasuryPart = 'budgets' | 'recent' | 'categories' | 'gold';

export interface WorldTreasury {
  currency: string;
  /** What the gold holding is worth, part of the total as on the Finance page. */
  gold: number;
  wallets: {
    id: string;
    name: string;
    type: WalletType;
    color: string;
    currency: string;
    balance: number;
    art: WorldArt;
  }[];
  budgets: { id: string; categoryId: string | null; name: string; limit: number; spent: number }[];
  categories: { id: string; name: string; type: 'income' | 'expense'; art: WorldArt }[];
  /** Newest first. */
  recent: {
    id: string;
    type: 'income' | 'expense';
    amount: number;
    walletId: string;
    categoryId: string;
    note: string;
    date: string;
    /** Part of this month's budgets. */
    counts: boolean;
  }[];
  missing: TreasuryPart[];
}

interface TreasurySource {
  /** null, here and below: could not be loaded. */
  wallets: readonly Wallet[] | null;
  budgets: readonly Budget[] | null;
  categories: readonly FinanceCategory[] | null;
  transactions: readonly Transaction[] | null;
  /** 0 for someone without gold. */
  goldValue: number | null;
  /** YYYY-MM */
  month: string;
}

/** What the isle has room for; the list beside it holds everything. Same as `engine/treasury.js`. */
const MAX_WALLETS = 5;
const MAX_BUDGETS = 7;
const RECENT = 60;

const COLORS: Record<TaskColor, string> = {
  gold: '#e0a21f',
  mint: '#3fb883',
  violet: '#8f6fd6',
  cyan: '#31b7c7',
  rose: '#ee6f95',
  amber: '#d98a45',
  blue: '#4f8fe0',
};

/** Puts the `room` highest by `weight` first, both halves in their own order, so little moves about. */
function highestFirst<T>(list: readonly T[], room: number, weight: (x: T) => number): T[] {
  const top = new Set([...list].sort((a, b) => weight(b) - weight(a)).slice(0, room));
  return [...list.filter((x) => top.has(x)), ...list.filter((x) => !top.has(x))];
}

/** null when the wallets are missing: there is no treasury to show without them. */
export function toWorldTreasury(source: TreasurySource): WorldTreasury | null {
  const { wallets, budgets, transactions, month } = source;
  if (!wallets) return null;
  const categories = source.categories ?? [];
  const excluded = new Set(categories.filter((c) => c.excludeFromTotals).map((c) => c.id));
  // The server's rule for `spent` (finance-budget.ts).
  const counts = (t: Transaction) =>
    t.type === 'expense' &&
    t.date.slice(0, 7) === month &&
    !t.overdraft &&
    !excluded.has(t.categoryId);
  const active = wallets.filter((w) => w.active);
  const missing: TreasuryPart[] = [];
  if (!budgets) missing.push('budgets');
  if (!transactions) missing.push('recent');
  if (!source.categories) missing.push('categories');
  if (source.goldValue === null) missing.push('gold');
  // The gold holding is priced in đồng: the total is too, when there is a wallet to add it to.
  const currency = active.some((w) => w.currency === 'VND')
    ? 'VND'
    : (active[0]?.currency ?? 'VND');

  return {
    currency,
    gold: source.goldValue ?? 0,
    wallets: highestFirst(active, MAX_WALLETS, (w) =>
      w.currency === currency ? w.balance : 0,
    ).map((w) => ({
      id: w.id,
      name: w.name,
      type: w.type,
      color: COLORS[w.color] ?? COLORS.violet,
      currency: w.currency,
      balance: w.balance,
      art: toWorldArt(w.icon),
    })),
    budgets: highestFirst(budgets ?? [], MAX_BUDGETS, (b) => b.spent / Math.max(b.limit, 1)).map(
      (b) => ({
        id: b.id,
        categoryId: b.categoryId,
        name: b.categoryName,
        limit: b.limit,
        spent: b.spent,
      }),
    ),
    categories: categories.map((c) => ({
      id: c.id,
      name: c.name,
      type: c.type,
      art: toWorldArt(c.icon),
    })),
    recent: (transactions ?? [])
      .map((t) => ({
        id: t.id,
        type: t.type,
        amount: t.amount,
        walletId: t.walletId,
        categoryId: t.categoryId,
        note: t.note ?? '',
        date: t.date.slice(0, 10),
        counts: counts(t),
      }))
      // Every one behind this month's budgets, and the latest of the rest.
      .filter((t, i) => i < RECENT || t.counts),
    missing,
  };
}
