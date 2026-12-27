'use client';

import { queryOptions, useQuery } from '@tanstack/react-query';

import { apiClient } from '@/libs/axios';
import type { ApiResponse, Task } from '@/types';

export const taskQuery = (id: string | null) =>
  queryOptions({
    queryKey: ['task', id],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<Task>>(`/tasks/${id}`);
      return data.data ?? null;
    },
    enabled: !!id,
  });

export function useTaskById(id: string | null) {
  return useQuery(taskQuery(id));
}
