'use client';

import { useCallback, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/constants/query-keys';
import { taskQuery } from '@/features/dashboard/hooks/useTaskById';
import { useToggleHabitLog } from '@/features/dashboard/hooks/useToggleHabitLog';
import { useToggleTaskLog } from '@/features/dashboard/hooks/useToggleTaskLog';
import { useUpdateQuestStatus } from '@/features/dashboard/hooks/useUpdateQuestStatus';
import { useUpdateTask } from '@/features/dashboard/hooks/useUpdateTask';
import type { CalendarItem, ProgressReward } from '@/types';

import { isMultiDayTask, tickKey, type Ticks } from '../utils/item-ticks';

export type TickResult =
  | { ok: true; reward: ProgressReward | null }
  /** `finished`: the whole multi-day task is done, so one day of it cannot be reopened. */
  | { ok: false; reason: 'failed' | 'finished' };

const rewardIn = (data: unknown) =>
  (data as { reward?: ProgressReward } | null | undefined)?.reward ?? null;

/**
 * Ticks a calendar item done or open again, with the same requests as the dashboard's own tick.
 * `ticks` holds the answers the calendar has not caught up with yet.
 */
export function useItemTicks() {
  const queryClient = useQueryClient();
  const { mutateAsync: updateTask } = useUpdateTask();
  const { mutateAsync: updateQuest } = useUpdateQuestStatus();
  const { mutateAsync: toggleHabit } = useToggleHabitLog();
  const { mutateAsync: toggleTaskLog } = useToggleTaskLog();
  const [ticks, setTicks] = useState<Ticks>({});
  const saving = useRef(new Set<string>());
  /** Ticks whose calendar reload has not come back. */
  const settling = useRef(0);

  const save = useCallback(
    async ({ sourceType, sourceId, date }: CalendarItem, done: boolean): Promise<TickResult> => {
      if (sourceType === 'quest') {
        return { ok: true, reward: rewardIn(await updateQuest({ id: sourceId, done })) };
      }
      if (sourceType === 'habit') {
        const log = await toggleHabit({ habitId: sourceId, date, done });
        return { ok: true, reward: rewardIn(log) };
      }
      const task = await queryClient.fetchQuery({ ...taskQuery(sourceId), staleTime: 0 });
      if (!task) return { ok: false, reason: 'failed' };
      if (!isMultiDayTask(task)) {
        const saved = await updateTask({ id: sourceId, status: done ? 'done' : 'todo' });
        return { ok: true, reward: rewardIn(saved) };
      }
      if (!done && task.status === 'done') return { ok: false, reason: 'finished' };
      const log = await toggleTaskLog({ taskId: sourceId, date, done });
      if (done && task.status === 'todo') {
        // The day itself is saved by now; a failure here must not say otherwise.
        await updateTask({ id: sourceId, status: 'in_progress' }).catch(() => undefined);
      }
      return { ok: true, reward: rewardIn(log) };
    },
    [queryClient, toggleHabit, toggleTaskLog, updateQuest, updateTask],
  );

  /** Resolves to null when the same item is still being saved. */
  const tick = useCallback(
    async (item: CalendarItem, done: boolean): Promise<TickResult | null> => {
      const key = tickKey(item);
      if (item.sourceType === 'event' || saving.current.has(key)) return null;
      saving.current.add(key);
      settling.current += 1;
      setTicks((all) => ({ ...all, [key]: done }));

      const result = await save(item, done).catch(
        (): TickResult => ({ ok: false, reason: 'failed' }),
      );
      saving.current.delete(key);
      if (!result.ok) {
        setTicks((all) => Object.fromEntries(Object.entries(all).filter(([k]) => k !== key)));
      }
      // Not awaited by the caller: the answer is known, only the calendar is still on its way. The
      // last one to finish drops them all, as a tick made meanwhile restarts the others' reload.
      void queryClient
        .refetchQueries(
          { queryKey: queryKeys.calendar.all, type: 'active' },
          { cancelRefetch: false },
        )
        .finally(() => {
          settling.current -= 1;
          // A reload that failed leaves the old answers in place, and the ticks still needed.
          const behind = queryClient
            .getQueryCache()
            .findAll({ queryKey: queryKeys.calendar.all, type: 'active' })
            .some((query) => query.state.isInvalidated);
          if (settling.current === 0 && !behind) setTicks({});
        });
      return result;
    },
    [queryClient, save],
  );

  return { ticks, tick };
}
