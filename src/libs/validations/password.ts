export type PasswordChecks = { length: boolean; upper: boolean; digit: boolean };

/** The rules of `passwordSchema`, one by one, so a form can show which are already met. */
export function passwordChecks(password: string): PasswordChecks {
  return {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    digit: /[0-9]/.test(password),
  };
}
