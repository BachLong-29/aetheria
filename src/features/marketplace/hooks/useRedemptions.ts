'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiClient } from '@/libs/axios';
import type { ApiResponse, Redemption } from '@/types';

/** The user's redeemed rewards, newest first. */
export function useRedemptions() {
  return useQuery({
    queryKey: ['redemptions'],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<Redemption[]>>('/redemptions');
      return data.data;
    },
  });
}

/** Marks a redeemed reward as used, or back to waiting. */
export function useSetRedemptionUsed() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, used }: { id: string; used: boolean }) => {
      const { data } = await apiClient.patch<ApiResponse<Redemption>>(`/redemptions/${id}`, {
        used,
      });
      return data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['redemptions'] }),
  });
}
