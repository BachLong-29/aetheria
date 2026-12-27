'use client';

import { useMemo } from 'react';
import { useQueries } from '@tanstack/react-query';

import { useCategories } from '@/features/dashboard/hooks/useCategories';
import { useHabits } from '@/features/dashboard/hooks/useHabits';
import { useQuestById } from '@/features/dashboard/hooks/useQuestById';
import { taskQuery, useTaskById } from '@/features/dashboard/hooks/useTaskById';
import { useEventOccurrences, useEvents } from '@/features/events/hooks/useEvents';
import { useProjects } from '@/features/projects/hooks/useProjects';
import { useTaskBlocks } from '@/features/schedule/hooks/useScheduleBlocks';
import type { CalendarItem } from '@/types';

import { toItemDetails, type ItemDetails, type ItemSource } from '../utils/item-details';

/**
 * Everything known about one calendar item. `details` is null while its own record loads; names of
 * the things around it (category, project, …) join in as they arrive. `failed`: the record could
 * not be loaded, or no longer exists.
 */
export function useItemDetails(item: CalendarItem): {
  details: ItemDetails | null;
  failed: boolean;
} {
  const { sourceType, sourceId, date } = item;
  const taskId = sourceType === 'task' ? sourceId : null;

  const task = useTaskById(taskId);
  const sessions = useTaskBlocks(taskId ?? undefined);
  const habits = useHabits();
  const quest = useQuestById(sourceType === 'quest' ? sourceId : null);
  const occurrences = useEventOccurrences(date, date, sourceType === 'event');
  const events = useEvents();
  const categories = useCategories();
  const projects = useProjects();
  const dependsOn = useQueries({
    queries: (task.data?.dependencies ?? []).map(taskQuery),
    combine: (results) => results.flatMap((r) => (r.data ? [r.data.name] : [])),
  });

  const source = useMemo((): ItemSource | null => {
    const category = (id?: string) => categories.data?.find((c) => c.id === id)?.name;
    switch (sourceType) {
      case 'task':
        // Its sessions are part of the record: without them the progress would be wrong.
        if (!task.data || sessions.isPending) return null;
        return {
          type: 'task',
          task: task.data,
          sessions: sessions.data ?? [],
          category: category(task.data.tagId),
          project: projects.data?.find((p) => p.id === task.data?.projectId)?.name,
          replacesHabit: habits.data?.find((h) => h.id === task.data?.habitRef)?.name,
          dependsOn,
        };
      case 'habit': {
        const habit = habits.data?.find((h) => h.id === sourceId);
        return habit ? { type: 'habit', habit, category: category(habit.tagId) } : null;
      }
      case 'quest':
        return quest.data ? { type: 'quest', quest: quest.data } : null;
      case 'event': {
        const occurrence = occurrences.data?.find((o) => o.id === item.id);
        if (!occurrence) return null;
        const ruleId = occurrence.seriesId ?? occurrence.eventId;
        const rule = events.data?.find((e) => e.id === ruleId);
        return { type: 'event', occurrence, rule, category: category(occurrence.tagId) };
      }
    }
  }, [
    sourceType,
    sourceId,
    item.id,
    task.data,
    sessions.isPending,
    sessions.data,
    habits.data,
    quest.data,
    occurrences.data,
    events.data,
    categories.data,
    projects.data,
    dependsOn,
  ]);

  const own = { task, habit: habits, quest, event: occurrences }[sourceType];
  return {
    details: useMemo(() => source && toItemDetails(item, source), [item, source]),
    failed: !source && (own.isError || (own.isSuccess && !own.isFetching && !sessions.isLoading)),
  };
}
