'use client';

import { useMutation } from '@tanstack/react-query';

import { useRouter } from '@/i18n/navigation';

import { apiClient } from '@/libs/axios';
import type { ApiResponse, WebSession } from '@/types';

import { useAuthStore } from '../stores/auth.store';
import type { LoginFormValues } from '../schemas';
import { getCallbackUrl } from '../utils';

async function login(credentials: LoginFormValues): Promise<ApiResponse<WebSession>> {
  const { data } = await apiClient.post<ApiResponse<WebSession>>('/auth/login', credentials);
  return data;
}

export function useLogin() {
  const setUser = useAuthStore((s) => s.setUser);
  const router = useRouter();

  return useMutation({
    mutationFn: login,
    onSuccess: (data) => {
      setUser(data.data.user);
      router.push(getCallbackUrl());
    },
  });
}
