'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { apiClient } from '@/libs/axios';
import type { ApiResponse } from '@/types';

/** `POST /tasks/bulk-delete` — permanently deletes the given tasks. Resolves to how many went. */
export function useBulkDeleteTasks() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (ids: string[]): Promise<number> => {
      const { data } = await apiClient.post<ApiResponse<{ deleted: number }>>(
        '/tasks/bulk-delete',
        { ids },
      );
      return data.data?.deleted ?? 0;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
  });
}
