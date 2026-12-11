'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/constants/query-keys';
import { useProfile } from '@/features/profile/hooks/useProfile';
import { apiClient } from '@/libs/axios';
import type { ApiResponse, CombinedProfileResponse } from '@/types';

const NONE: readonly string[] = [];

/** The weeks (Mondays) marked as planned, newest first. Empty until the profile has loaded. */
export function usePlannedWeeks(): { weeks: readonly string[]; isLoaded: boolean } {
  const { data } = useProfile();
  return { weeks: data?.settings.plannedWeeks ?? NONE, isLoaded: data !== undefined };
}

/**
 * Marks or unmarks one week as planned. The page shows the change straight away and puts the old
 * list back if the server refuses it.
 */
function useSetWeekPlanned() {
  const queryClient = useQueryClient();
  const key = queryKeys.profile.me();

  return useMutation({
    mutationFn: async ({ weekStart, planned }: { weekStart: string; planned: boolean }) => {
      const { data } = await apiClient.put<ApiResponse<string[]>>('/plan-weeks', {
        weekStart,
        planned,
      });
      return data.data;
    },
    onMutate: async ({ weekStart, planned }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const before = queryClient.getQueryData<CombinedProfileResponse>(key);
      if (before) {
        const rest = before.settings.plannedWeeks.filter((w) => w !== weekStart);
        queryClient.setQueryData<CombinedProfileResponse>(key, {
          ...before,
          settings: {
            ...before.settings,
            plannedWeeks: planned ? [weekStart, ...rest].sort().reverse() : rest,
          },
        });
      }
      return { before };
    },
    onError: (_err, _vars, context) => {
      if (context?.before) queryClient.setQueryData(key, context.before);
    },
    // Refetch either way: the server's list is the truth, and this settles quick toggles that
    // overlapped.
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });
}

/** Whether the week starting `weekStart` is marked as planned, and a setter that saves it. */
export function useWeekPlanned(weekStart: string): [boolean, (done: boolean) => void] {
  const { weeks } = usePlannedWeeks();
  const { mutate } = useSetWeekPlanned();
  return [weeks.includes(weekStart), (planned) => mutate({ weekStart, planned })];
}
