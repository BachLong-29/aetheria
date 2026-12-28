export type Role = 'admin' | 'user' | 'moderator';

export interface User {
  id: string;
  email: string;
  name: string;
  avatar?: string;
  role: Role;
  createdAt: string;
  updatedAt: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthSession {
  user: User;
  tokens: AuthTokens;
}

/** What the web gets on signing in: the tokens stay in httpOnly cookies. */
export type WebSession = Pick<AuthSession, 'user'>;

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterCredentials {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}

/** Answer to starting or resending a sign-up. Both times are in seconds. */
export interface RegistrationStart {
  registrationId: string;
  resendAfter: number;
  expiresIn: number;
}
