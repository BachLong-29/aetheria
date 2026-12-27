'use client';

import { useQuery } from '@tanstack/react-query';

import { apiClient } from '@/libs/axios';
import { queryKeys } from '@/constants/query-keys';
import type { ApiResponse, Quest } from '@/types';

export function useQuestById(id: string | null) {
  return useQuery({
    queryKey: queryKeys.quests.detail(id),
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<Quest>>(`/quests/${id}`);
      return data.data ?? null;
    },
    enabled: !!id,
  });
}
