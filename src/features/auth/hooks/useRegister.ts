'use client';

import { useMutation } from '@tanstack/react-query';
import { useLocale } from 'next-intl';

import { useRouter } from '@/i18n/navigation';
import { setTokens } from '@/libs/axios/instance';
import { authEndpoints } from '@/services/endpoints/auth';
import type { RegistrationStart } from '@/types';

import { useAuthStore } from '../stores/auth.store';
import type { RegisterFormValues } from '../schemas';
import { getCallbackUrl } from '../utils';

function unwrap<T>(data: T | undefined): T {
  if (!data) throw new Error('Empty response');
  return data;
}

/** Sends the code. Nothing is created until it is typed back. */
export function useStartRegistration() {
  const locale = useLocale();

  return useMutation({
    mutationFn: async (values: RegisterFormValues): Promise<RegistrationStart> =>
      unwrap((await authEndpoints.registerStart({ ...values, locale })).data.data),
  });
}

export function useResendCode() {
  return useMutation({
    mutationFn: async (registrationId: string): Promise<RegistrationStart> =>
      unwrap((await authEndpoints.registerResend(registrationId)).data.data),
  });
}

/** The right code creates the account and signs in, the same way a login does. */
export function useVerifyRegistration() {
  const setUser = useAuthStore((s) => s.setUser);
  const router = useRouter();

  return useMutation({
    mutationFn: async ({ registrationId, code }: { registrationId: string; code: string }) =>
      unwrap((await authEndpoints.registerVerify(registrationId, code)).data.data),
    onSuccess: ({ user, tokens }) => {
      setTokens(tokens.accessToken, tokens.refreshToken);
      setUser(user);
      router.push(getCallbackUrl());
    },
  });
}
