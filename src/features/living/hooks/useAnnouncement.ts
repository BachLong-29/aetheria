'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiClient } from '@/libs/axios';
import type { ApiResponse } from '@/types';
import type { Announcement } from '@/types/announcement';

export function useAnnouncement() {
  return useQuery({
    queryKey: ['announcement'],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<Announcement>>('/announcement');
      return data.data ?? null;
    },
  });
}

export function useClaimGift() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => apiClient.post<ApiResponse<null>>('/announcement/claim'),
    // Also after a refusal: it means what is on screen is out of date.
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['announcement'] });
      queryClient.invalidateQueries({ queryKey: ['profile'] });
    },
  });
}
