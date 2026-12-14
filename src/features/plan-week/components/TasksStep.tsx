'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { Icon } from '@/components/common/Icon';
import { dayLabel } from '@/features/dashboard/components/schedule/week-strip';
import { useTasks } from '@/features/dashboard/hooks/useTasks';
import { useScheduleBlocks } from '@/features/schedule/hooks/useScheduleBlocks';
import { useUpdateTask } from '@/features/dashboard/hooks/useUpdateTask';
import { EditTaskModal } from '@/features/tasks/components/shared/EditTaskModal';
import { taskToUITask } from '@/features/tasks/data/adapters';
import type { Task } from '@/types';

import { taskDaysInWeek } from '../utils/week-plan';
import { DayGroup, groupByDay, rowBtn, StepShell } from './StepShell';

export function TasksStep({ from, to }: { from: string; to: string }) {
  const t = useTranslations('planWeek');
  const { data: tasks = [], isLoading } = useTasks(from, to);
  const { data: blocks = [] } = useScheduleBlocks({ from, to, sourceType: 'task' });
  const { mutate: updateTask, isPending } = useUpdateTask();
  const [editing, setEditing] = useState<Task | null>(null);

  // A task that stands in for one habit occurrence belongs to the habit step.
  const own = tasks.filter((task) => !task.habitRef);
  // A task shows on every day it has a session, so one worked on over two days is on both; with
  // no session it sits on its start day (the week's first day if it began earlier).
  const groups = groupByDay(
    own.flatMap((task) => taskDaysInWeek(task, blocks, from, to).map((day) => ({ day, task }))),
    (entry) => entry.day,
  );

  return (
    <StepShell title={t('tasks.title')} hint={t('tasks.hint')}>
      {isLoading ? (
        <p className="text-[12px] text-[var(--text-lo)]">…</p>
      ) : groups.length === 0 ? (
        <p className="text-[12px] text-[var(--text-lo)]">{t('tasks.empty')}</p>
      ) : (
        groups.map(([day, entries]) => (
          <DayGroup key={day} label={dayLabel(day)}>
            {entries.map(({ task }) => (
              <div
                key={task.id}
                className="flex items-center gap-2 text-[13px] text-[var(--text-hi)]"
              >
                <Icon icon={task.icon} className="text-[16px]" />
                <span className="min-w-0 flex-1 truncate">{task.name}</span>
                {task.endDate && task.endDate !== task.startDate && (
                  <span className="text-[11px] text-[var(--text-lo)]">→ {task.endDate}</span>
                )}
                <button
                  type="button"
                  className={rowBtn}
                  aria-label={`${t('tasks.edit')}: ${task.name}`}
                  onClick={() => setEditing(task)}
                >
                  {t('tasks.edit')}
                </button>
              </div>
            ))}
          </DayGroup>
        ))
      )}

      <EditTaskModal
        task={editing ? taskToUITask(editing) : null}
        open={editing !== null}
        onClose={() => setEditing(null)}
        saving={isPending}
        onSave={(id, payload, onSuccess) =>
          updateTask(
            { id, ...payload },
            {
              onSuccess: () => {
                setEditing(null);
                onSuccess();
              },
            },
          )
        }
      />
    </StepShell>
  );
}
