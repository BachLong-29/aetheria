'use client';

import { useLocale, useTranslations } from 'next-intl';

import { Button } from '@/components/ui/Button';
import { cn } from '@/libs/utils';

import { RARITY_COLOR, RARITY_LABEL } from '../constants';
import { useRedemptions, useSetRedemptionUsed } from '../hooks/useRedemptions';
import { redemptionCost } from '../utils/redemption-cost';

/** Everything the user has bought, with a switch for "I've enjoyed this one". */
export function RedeemedList() {
  const t = useTranslations('marketplace.redeemed');
  const locale = useLocale();
  const { data, isPending, isError } = useRedemptions();
  const { mutate: setUsed, isPending: saving, variables } = useSetRedemptionUsed();

  if (isPending) return <div className={note}>{t('loading')}</div>;
  if (isError) return <div className={note}>{t('loadError')}</div>;
  if (data.length === 0) {
    return (
      <div className={note}>
        <div className="mb-1 text-[var(--text-hi)]">{t('emptyTitle')}</div>
        {t('emptyBody')}
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-2.5">
      {data.map((r) => {
        const used = Boolean(r.usedAt);
        const busy = saving && variables?.id === r.id;
        const meta = [new Date(r.createdAt).toLocaleDateString(locale), redemptionCost(r)]
          .filter(Boolean)
          .join(' · ');
        return (
          <li key={r.id} className={cn(row, used && 'opacity-60')}>
            <span className={iconBox} style={{ color: RARITY_COLOR[r.rarity] }} aria-hidden="true">
              {r.icon || '🎁'}
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[14px] font-bold text-[var(--text-hi)]">{r.name}</div>
              <div className="truncate text-[11px] text-[var(--text-mid)]">
                <span style={{ color: RARITY_COLOR[r.rarity] }}>{RARITY_LABEL[r.rarity]}</span>
                {meta ? ` · ${meta}` : ''}
              </div>
            </div>
            <Button
              type="button"
              variant={used ? 'ghost' : 'violet'}
              size="sm"
              disabled={busy}
              aria-pressed={used}
              onClick={() => setUsed({ id: r.id, used: !used })}
            >
              {used ? t('used') : t('markUsed')}
            </Button>
          </li>
        );
      })}
    </ul>
  );
}

const note =
  'py-12 text-center text-[13px] text-[var(--text-mid)] font-[var(--font-title)] tracking-[0.1em]';
const row =
  'flex items-center gap-3 rounded-[12px] border border-[var(--border)] bg-[var(--panel)] px-3 py-2.5 transition-opacity';
const iconBox =
  'flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-current/30 bg-[var(--panel2)] text-[22px]';
