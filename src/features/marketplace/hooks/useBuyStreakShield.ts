'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { apiClient } from '@/libs/axios';
import type { ApiResponse } from '@/types';

interface BuyShieldResult {
  coins: number;
  streakShields: number;
}

export function useBuyStreakShield() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.post<ApiResponse<BuyShieldResult>>('/streak/shield');
      return data.data;
    },
    // The balance and the shield count both live on the profile.
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['profile'] });
    },
  });
}
