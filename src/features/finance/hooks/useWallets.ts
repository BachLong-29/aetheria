'use client';

import { useQuery } from '@tanstack/react-query';

import { financeEndpoints } from '@/services/endpoints/finance';

export function useWallets(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['finance', 'wallets'],
    enabled: options?.enabled ?? true,
    queryFn: async () => {
      const { data } = await financeEndpoints.listWallets();
      return data.data ?? [];
    },
  });
}
