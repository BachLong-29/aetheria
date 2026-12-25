import { apiClient } from '@/libs/axios';
import type {
  ApiResponse,
  AuthSession,
  LoginCredentials,
  RegisterCredentials,
  RegistrationStart,
  User,
} from '@/types';

export const authEndpoints = {
  login: (credentials: LoginCredentials) =>
    apiClient.post<ApiResponse<AuthSession>>('/auth/login', credentials),

  registerStart: (credentials: RegisterCredentials & { locale: string }) =>
    apiClient.post<ApiResponse<RegistrationStart>>('/auth/register/start', credentials),

  registerResend: (registrationId: string) =>
    apiClient.post<ApiResponse<RegistrationStart>>('/auth/register/resend', { registrationId }),

  registerVerify: (registrationId: string, code: string) =>
    apiClient.post<ApiResponse<AuthSession>>('/auth/register/verify', { registrationId, code }),

  google: (credential: string) =>
    apiClient.post<ApiResponse<AuthSession>>('/auth/google', { credential }),

  refresh: (refreshToken: string) =>
    apiClient.post<ApiResponse<{ accessToken: string; refreshToken: string }>>('/auth/refresh', {
      refreshToken,
    }),

  me: () => apiClient.get<ApiResponse<User>>('/users/me'),
};
