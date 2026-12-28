'use client';

import { useRouter } from 'next/navigation';

import { useQueryClient } from '@tanstack/react-query';

import { AUTH_ROUTES } from '@/constants/auth';
import { authEndpoints } from '@/services/endpoints/auth';
import { useFocusStore } from '@/stores/focus.store';

import { useAuthStore } from '../stores/auth.store';

export function useLogout() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const clearAuth = useAuthStore((s) => s.clearAuth);

  return async function logout() {
    // First, or proxy.ts still sees a session and bounces /login back to the dashboard.
    await authEndpoints.logout().catch(() => undefined);
    // Clear Zustand in-memory state
    clearAuth();
    // Invalidate all cached queries
    queryClient.clear();
    useFocusStore.getState().clear();
    router.push(AUTH_ROUTES.LOGIN);
  };
}
