import { apiClient } from '@/libs/axios';
import type {
  ApiResponse,
  LoginCredentials,
  RegisterCredentials,
  RegistrationStart,
  User,
  WebSession,
} from '@/types';

export const authEndpoints = {
  login: (credentials: LoginCredentials) =>
    apiClient.post<ApiResponse<WebSession>>('/auth/login', credentials),

  registerStart: (credentials: RegisterCredentials & { locale: string }) =>
    apiClient.post<ApiResponse<RegistrationStart>>('/auth/register/start', credentials),

  registerResend: (registrationId: string) =>
    apiClient.post<ApiResponse<RegistrationStart>>('/auth/register/resend', { registrationId }),

  registerVerify: (registrationId: string, code: string) =>
    apiClient.post<ApiResponse<WebSession>>('/auth/register/verify', { registrationId, code }),

  google: (credential: string) =>
    apiClient.post<ApiResponse<WebSession>>('/auth/google', { credential }),

  logout: () => apiClient.post<ApiResponse<null>>('/auth/logout'),

  me: () => apiClient.get<ApiResponse<User>>('/users/me'),
};
