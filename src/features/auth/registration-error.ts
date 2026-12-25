import axios from 'axios';

const CODES = [
  'invalid_code',
  'code_expired',
  'too_many_attempts',
  'too_many_requests',
  'email_taken',
  'mail_unavailable',
] as const;

export type RegistrationErrorKey = (typeof CODES)[number] | 'generic';

/** The server names what went wrong in `message`; anything else reads as a general failure. */
export function registrationErrorKey(error: unknown): RegistrationErrorKey {
  const message = axios.isAxiosError(error)
    ? (error.response?.data as { message?: string } | undefined)?.message
    : undefined;
  return CODES.find((code) => code === message) ?? 'generic';
}
