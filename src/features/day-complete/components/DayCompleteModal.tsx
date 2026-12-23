'use client';

import { useLocale, useTranslations } from 'next-intl';

import { Button } from '@/components/ui/Button';
import { Modal, ModalBody, ModalFoot } from '@/components/ui/Modal';
import { useDayCompleteStore } from '@/stores/day-complete.store';

const SPARKS = [
  { left: '12%', delay: '0s', glyph: '✦' },
  { left: '28%', delay: '0.35s', glyph: '✧' },
  { left: '46%', delay: '0.1s', glyph: '✦' },
  { left: '64%', delay: '0.5s', glyph: '✧' },
  { left: '80%', delay: '0.2s', glyph: '✦' },
  { left: '92%', delay: '0.6s', glyph: '✧' },
];

/** Shown on the tick that left nothing owed today. */
export function DayCompleteModal() {
  const t = useTranslations('dayComplete');
  const locale = useLocale();
  const day = useDayCompleteStore((state) => state.day);
  const dismiss = useDayCompleteStore((state) => state.dismiss);

  const date = day
    ? new Date(`${day.date}T12:00:00`).toLocaleDateString(locale, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      })
    : '';

  return (
    <Modal open={day !== null} onClose={dismiss} maxWidth="380px" bottomSheet>
      <div className="plan-done-aura relative overflow-hidden px-6 pt-8 text-center">
        {SPARKS.map((s) => (
          <span
            key={s.left}
            aria-hidden
            className="plan-done-spark absolute top-1/2 text-[14px] text-[var(--gold)]"
            style={{ left: s.left, animationDelay: s.delay }}
          >
            {s.glyph}
          </span>
        ))}
        <div
          aria-hidden
          className="plan-done-badge mx-auto flex h-[84px] w-[84px] items-center justify-center rounded-full border-2 border-[var(--gold)] text-[40px] text-[var(--gold)]"
        >
          ✓
        </div>
        <h2 className="mt-5 [font-family:var(--f-title)] text-[22px] font-bold tracking-[0.04em] text-[var(--text-hi)]">
          {t('title')}
        </h2>
        <p className="mt-1 text-[12px] text-[var(--gold)]">
          {date} · {t('count', { total: day?.total ?? 0 })}
        </p>
      </div>
      <ModalBody className="text-center">{t('body')}</ModalBody>
      <ModalFoot className="sm:justify-center">
        <Button variant="primary" className="w-full sm:w-auto" onClick={dismiss}>
          {t('close')}
        </Button>
      </ModalFoot>
    </Modal>
  );
}
