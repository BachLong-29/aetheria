'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';

import { shiftDay, weekDaysOf } from '@/features/dashboard/components/schedule/week-strip';
import { toLocalDate } from '@/features/tasks/utils/date.utils';
import { cn } from '@/libs/utils';

import { useWeekPlanned } from '../hooks/useWeekPlanned';
import { defaultPlanWeek, stepAfterKey, weekStartOf } from '../utils/week-plan';
import { BudgetStep } from './BudgetStep';
import { EventsStep } from './EventsStep';
import { HabitsStep } from './HabitsStep';
import { OverviewStep } from './OverviewStep';
import { QuestsStep } from './QuestsStep';
import { rowBtn } from './StepShell';
import { PlanDoneModal } from './PlanDoneModal';
import { TasksStep } from './TasksStep';

const STEPS = ['events', 'habits', 'tasks', 'quests', 'budget', 'overview'] as const;

export function PlanWeekPage({ initialWeek }: { initialWeek?: string }) {
  const t = useTranslations('planWeek');
  const today = toLocalDate(new Date());
  const [weekStart, setWeekStart] = useState(() =>
    initialWeek ? weekStartOf(initialWeek) : defaultPlanWeek(today),
  );
  const [step, setStep] = useState(0);
  const [planned, setPlanned] = useWeekPlanned(weekStart);
  const [celebrate, setCelebrate] = useState(false);

  const days = weekDaysOf(weekStart);
  const from = days[0] ?? weekStart;
  const to = days[6] ?? weekStart;
  const current = STEPS[step] ?? 'events';
  const last = step === STEPS.length - 1;

  // Left and right arrows walk the steps, unless the key belongs to something else: a field being
  // typed in, a shortcut, or a dialog or sheet open on top of the page.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const target = e.target instanceof HTMLElement ? e.target : null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (document.querySelector('.fixed.inset-0')) return;
      setStep((current) => {
        const next = stepAfterKey(e.key, current, STEPS.length);
        return next ?? current;
      });
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  function changeWeek(by: number) {
    setWeekStart((w) => shiftDay(w, by * 7));
    setStep(0);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex flex-wrap items-center gap-3 border-b border-[var(--border)] px-4 py-3">
        <div className="min-w-0 flex-1">
          <div className="[font-family:var(--f-title)] text-[18px] font-bold text-[var(--text-hi)]">
            {t('title')}
          </div>
          <div className="text-[12px] text-[var(--text-lo)]">
            {from} → {to}
            {planned && <span className="ml-2 text-[var(--gold)]">✓ {t('planned')}</span>}
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button type="button" className={rowBtn} onClick={() => changeWeek(-1)}>
            ← {t('prevWeek')}
          </button>
          <button type="button" className={rowBtn} onClick={() => changeWeek(1)}>
            {t('nextWeek')} →
          </button>
        </div>
      </header>

      <nav className="flex gap-1 overflow-x-auto border-b border-[var(--border)] px-4 py-2">
        {STEPS.map((s, i) => (
          <button
            key={s}
            type="button"
            onClick={() => setStep(i)}
            aria-current={i === step ? 'step' : undefined}
            className={cn(
              rowBtn,
              'whitespace-nowrap',
              i === step && 'border-[var(--gold)] text-[var(--gold)]',
            )}
          >
            {i + 1}. {t(`steps.${s}`)}
          </button>
        ))}
      </nav>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {current === 'events' && <EventsStep from={from} to={to} />}
        {current === 'habits' && <HabitsStep weekStart={weekStart} />}
        {current === 'tasks' && <TasksStep from={from} to={to} />}
        {current === 'quests' && <QuestsStep from={from} to={to} />}
        {current === 'budget' && <BudgetStep weekStart={weekStart} today={today} />}
        {current === 'overview' && <OverviewStep weekStart={weekStart} />}
      </div>

      <footer className="flex items-center justify-between gap-2 border-t border-[var(--border)] px-4 py-3">
        <button
          type="button"
          className={rowBtn}
          disabled={step === 0}
          onClick={() => setStep((s) => Math.max(0, s - 1))}
        >
          {t('back')}
        </button>
        {last ? (
          <button
            type="button"
            className={cn(rowBtn, 'border-[var(--gold)] text-[var(--gold)]')}
            onClick={() => {
              setPlanned(!planned);
              // Only marking it planned is worth a fanfare, not undoing it.
              if (!planned) setCelebrate(true);
            }}
          >
            {planned ? t('markUndone') : t('markDone')}
          </button>
        ) : (
          <button
            type="button"
            className={cn(rowBtn, 'border-[var(--gold)] text-[var(--gold)]')}
            onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
          >
            {t('next')}
          </button>
        )}
      </footer>
      <PlanDoneModal
        open={celebrate}
        range={`${from} → ${to}`}
        onClose={() => setCelebrate(false)}
      />
    </div>
  );
}
