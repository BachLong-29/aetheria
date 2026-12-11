'use client';

import { useState } from 'react';

import { useCreateTask } from '@/features/dashboard/hooks/useCreateTask';
import { useDeleteTask } from '@/features/dashboard/hooks/useDeleteTask';
import { useCreateScheduleBlock } from '@/features/schedule/hooks/useScheduleBlocks';
import type { TaskColor } from '@/types';
import type { Habit } from '@/types/habit';

/**
 * Moves one occurrence of a habit to another time, leaving the habit's own schedule alone: a task
 * that points back at the habit takes that day over, and a block gives it the new time. The same
 * two writes the day view makes. If the block cannot be written the task is removed again, so a
 * half-made move never hides the habit's own time.
 */
export function useRescheduleHabitOccurrence() {
  const createTask = useCreateTask();
  const createBlock = useCreateScheduleBlock();
  const deleteTask = useDeleteTask();
  const [failed, setFailed] = useState(false);

  function reschedule(habit: Habit, date: string, time: string, onDone?: () => void) {
    const duration = habit.duration ?? 30;
    setFailed(false);
    createTask.mutate(
      {
        name: habit.name,
        icon: habit.icon,
        color: habit.color as TaskColor,
        tagId: habit.tagId || 'habit',
        startDate: date,
        duration,
        habitRef: habit.id,
      },
      {
        onError: () => setFailed(true),
        onSuccess: (created) => {
          if (!created?.id) return;
          createBlock.mutate(
            { sourceType: 'task', sourceId: created.id, date, startTime: time, duration },
            {
              onSuccess: onDone,
              onError: () => {
                setFailed(true);
                deleteTask.mutate(created.id);
              },
            },
          );
        },
      },
    );
  }

  return {
    reschedule,
    failed,
    pending: createTask.isPending || createBlock.isPending || deleteTask.isPending,
  };
}
