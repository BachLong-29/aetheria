'use client';

import { useTranslations } from 'next-intl';

import { DatePicker } from '@/components/ui/DatePicker';
import { parseLocalDate, toLocalDate } from '@/features/tasks/utils/date.utils';

import { dayLabel } from '@/features/dashboard/components/schedule/week-strip';
import { useMoveQuest } from '@/features/dashboard/hooks/useMoveQuest';
import { useQuests } from '@/features/dashboard/hooks/useQuests';

import { DayGroup, groupByDay, StepShell } from './StepShell';

export function QuestsStep({ from, to }: { from: string; to: string }) {
  const t = useTranslations('planWeek');
  const { data: quests = [], isLoading } = useQuests(from, to);
  const { mutate: move, isPending } = useMoveQuest();
  const groups = groupByDay(quests, (q) => q.dueDate.slice(0, 10));

  return (
    <StepShell title={t('quests.title')} hint={t('quests.hint')}>
      {isLoading ? (
        <p className="text-[12px] text-[var(--text-lo)]">…</p>
      ) : groups.length === 0 ? (
        <p className="text-[12px] text-[var(--text-lo)]">{t('quests.empty')}</p>
      ) : (
        groups.map(([day, list]) => (
          <DayGroup key={day} label={dayLabel(day)}>
            {list.map((quest) => (
              <div
                key={quest.id}
                className="flex items-center gap-2 text-[13px] text-[var(--text-hi)]"
              >
                <span className="min-w-0 flex-1 truncate">
                  {quest.done ? '✓ ' : ''}
                  {quest.title}
                </span>
                {quest.dueTime && (
                  <span className="text-[11px] text-[var(--text-lo)]">{quest.dueTime}</span>
                )}
                <DatePicker
                  value={parseLocalDate(quest.dueDate.slice(0, 10))}
                  disabled={isPending}
                  className="w-[170px]"
                  onChange={(d) => move({ id: quest.id, dueDate: toLocalDate(d) })}
                />
              </div>
            ))}
          </DayGroup>
        ))
      )}
    </StepShell>
  );
}
