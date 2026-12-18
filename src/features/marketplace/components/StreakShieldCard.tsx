'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { CoinIcon } from '@/components/common/CoinIcon';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { STREAK_SHIELD_COST, STREAK_SHIELD_MAX } from '@/constants/streak';

interface StreakShieldCardProps {
  coins: number;
  shields: number;
  buying: boolean;
  onBuy: () => void;
}

/** The one shop item that is not a user's own reward: it protects the streak from one missed day. */
export function StreakShieldCard({ coins, shields, buying, onBuy }: StreakShieldCardProps) {
  const t = useTranslations('marketplace.shield');
  const [confirming, setConfirming] = useState(false);
  const full = shields >= STREAK_SHIELD_MAX;
  const poor = coins < STREAK_SHIELD_COST;

  return (
    <div className={card}>
      <div className="flex min-w-0 items-center gap-3">
        <span className={glyph} aria-hidden>
          🛡
        </span>
        <div className="min-w-0">
          <div className={title}>{t('name')}</div>
          <div className={body}>{t('body')}</div>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-3 max-[640px]:w-full max-[640px]:justify-between">
        <span className={held}>{t('held', { count: shields, max: STREAK_SHIELD_MAX })}</span>
        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={() => setConfirming(true)}
          disabled={full || poor || buying}
        >
          <span className="flex items-center gap-1.5">
            {full ? (
              t('full')
            ) : (
              <>
                <CoinIcon className="h-4 w-4 !text-current" />
                {STREAK_SHIELD_COST}
              </>
            )}
          </span>
        </Button>
      </div>
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          onBuy();
        }}
        title={t('confirmTitle')}
        message={t('confirmBody', { cost: STREAK_SHIELD_COST })}
        confirmLabel={t('buy')}
        danger={false}
        loading={buying}
      />
    </div>
  );
}

const card =
  'mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--bg-2)] px-4 py-3 max-[640px]:flex-col max-[640px]:items-stretch';
const glyph =
  'flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--gold)] bg-[var(--gold)]/10 text-[20px]';
const title = 'text-[14px] font-bold text-[var(--text-hi)] [font-family:var(--f-title)]';
const body = 'text-[12px] text-[var(--text-md)]';
const held =
  'text-[11px] uppercase tracking-[0.12em] text-[var(--gold)] [font-family:var(--f-title)]';
