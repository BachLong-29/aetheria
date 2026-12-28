import axios, { type AxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';

import { clientEnv } from '@/configs/env';
import { AUTH_MODE_HEADER } from '@/constants/auth';
import { useDayCompleteStore } from '@/stores/day-complete.store';
import { useFocusStore } from '@/stores/focus.store';
import { useRewardStore } from '@/stores/reward.store';
import type { ProgressReward } from '@/types';
import type { DayCompleted } from '@/types/progress';

let isRefreshing = false;
let failedQueue: Array<{ resolve: () => void; reject: (error: unknown) => void }> = [];

function processQueue(error: unknown) {
  failedQueue.forEach(({ resolve, reject }) => (error ? reject(error) : resolve()));
  failedQueue = [];
}

/** The tokens are httpOnly cookies: the browser sends them, and only the server can end them. */
function endSession() {
  useFocusStore.getState().clear();
  void axios
    .post(`${clientEnv.NEXT_PUBLIC_API_URL}/auth/logout`)
    .catch(() => undefined)
    .finally(() => {
      window.location.href = '/login';
    });
}

export function createApiClient(baseURL?: string): AxiosInstance {
  const instance = axios.create({
    baseURL: baseURL ?? clientEnv.NEXT_PUBLIC_API_URL,
    timeout: 15_000,
    headers: { 'Content-Type': 'application/json', [AUTH_MODE_HEADER]: 'cookie' },
  });

  instance.interceptors.response.use(
    (response) => {
      // The API pays xp and coins when something is finished and says so in that response.
      const data = (
        response.data as
          | { data?: { reward?: ProgressReward; dayCompleted?: DayCompleted } }
          | undefined
      )?.data;
      if (data?.reward) useRewardStore.getState().announce(data.reward);
      if (data?.dayCompleted) useDayCompleteStore.getState().announce(data.dayCompleted);
      return response;
    },
    async (error: AxiosError) => {
      const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

      // A 401 from signing in means wrong credentials, not an expired session.
      const signingIn = originalRequest?.url?.startsWith('/auth/');
      if (error.response?.status === 401 && !originalRequest._retry && !signingIn) {
        if (isRefreshing) {
          return new Promise<void>((resolve, reject) => {
            failedQueue.push({ resolve, reject });
          }).then(() => instance(originalRequest));
        }

        originalRequest._retry = true;
        isRefreshing = true;

        try {
          await axios.post(`${clientEnv.NEXT_PUBLIC_API_URL}/auth/refresh`);
          processQueue(null);
          return instance(originalRequest);
        } catch (refreshError) {
          processQueue(refreshError);
          endSession();
          return Promise.reject(refreshError);
        } finally {
          isRefreshing = false;
        }
      }

      return Promise.reject(error);
    },
  );

  return instance;
}

export const apiClient = createApiClient();
