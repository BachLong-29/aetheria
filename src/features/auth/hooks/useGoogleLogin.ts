'use client';

import { useMutation } from '@tanstack/react-query';

import { useRouter } from '@/i18n/navigation';

import { apiClient } from '@/libs/axios';
import type { ApiResponse, WebSession } from '@/types';

import { useAuthStore } from '../stores/auth.store';
import { getCallbackUrl } from '../utils';

async function loginWithGoogle(credential: string): Promise<ApiResponse<WebSession>> {
  const { data } = await apiClient.post<ApiResponse<WebSession>>('/auth/google', { credential });
  return data;
}

export function useGoogleLogin() {
  const setUser = useAuthStore((s) => s.setUser);
  const router = useRouter();

  return useMutation({
    mutationFn: loginWithGoogle,
    onSuccess: (data) => {
      setUser(data.data.user);
      router.push(getCallbackUrl());
    },
  });
}
