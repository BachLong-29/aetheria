'use client';

import { useTranslations } from 'next-intl';

import { Icon } from '@/components/common/Icon';
import { dayLabel, weekDaysOf } from '@/features/dashboard/components/schedule/week-strip';
import { useCalendar } from '@/features/schedule/hooks/useCalendar';

import { DayGroup, StepShell } from './StepShell';

export function OverviewStep({ weekStart }: { weekStart: string }) {
  const t = useTranslations('planWeek');
  const days = weekDaysOf(weekStart);
  const { data: items = [], isLoading } = useCalendar(days[0] ?? weekStart, days[6] ?? weekStart);

  return (
    <StepShell title={t('overview.title')} hint={t('overview.hint')}>
      {isLoading ? (
        <p className="text-[12px] text-[var(--text-lo)]">…</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {days.map((day) => {
            const list = items
              .filter((i) => i.date === day)
              .sort((a, b) => (a.startTime ?? '99:99').localeCompare(b.startTime ?? '99:99'));
            return (
              <DayGroup key={day} label={dayLabel(day)}>
                {list.length === 0 ? (
                  <span className="text-[12px] text-[var(--text-lo)]">{t('overview.free')}</span>
                ) : (
                  list.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-2 text-[12px] text-[var(--text-hi)]"
                    >
                      <span className="w-10 shrink-0 text-[11px] text-[var(--text-lo)]">
                        {item.startTime ?? '·'}
                      </span>
                      <Icon icon={item.icon} className="text-[14px]" />
                      <span className="min-w-0 flex-1 truncate">{item.title}</span>
                      <span className="text-[10px] uppercase text-[var(--text-lo)]">
                        {item.sourceType}
                      </span>
                    </div>
                  ))
                )}
              </DayGroup>
            );
          })}
        </div>
      )}
    </StepShell>
  );
}
