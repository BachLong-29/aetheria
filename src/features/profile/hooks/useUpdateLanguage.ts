'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { apiClient } from '@/libs/axios';
import { queryKeys } from '@/constants/query-keys';
import type { Locale } from '@/i18n/config';
import type { ApiResponse, CombinedProfileResponse } from '@/types';

/**
 * Saves just the interface language. The cache is updated before the request returns: the page
 * is about to be reloaded in the new language, and a profile still holding the old one would
 * read as "the account says otherwise".
 */
export function useUpdateLanguage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (language: Locale) => {
      const { data } = await apiClient.put<ApiResponse<CombinedProfileResponse>>('/profile', {
        language,
      });
      return data.data;
    },
    onMutate: (language) => {
      queryClient.setQueryData<CombinedProfileResponse>(queryKeys.profile.me(), (old) =>
        old ? { ...old, settings: { ...old.settings, language } } : old,
      );
    },
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.profile.me(), data);
    },
  });
}
