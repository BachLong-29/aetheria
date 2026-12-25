/** A sign-up waiting on its code. Held by the panel, so it outlives the form and its tab. */
export interface PendingSignup {
  registrationId: string;
  email: string;
  /** Epoch ms. */
  resendAt: number;
  expiresAt: number;
  /** What was submitted: the same again goes back to the code instead of mailing a new one. */
  submitted: string;
  /** False while the user is back on the form. */
  open: boolean;
}

type Timing = { resendAfter: number; expiresIn: number };

/** The server's seconds as moments on this device's clock. */
export const deadlines = ({ resendAfter, expiresIn }: Timing) => ({
  resendAt: Date.now() + resendAfter * 1000,
  expiresAt: Date.now() + expiresIn * 1000,
});

/** Whether submitting `submitted` again can just reopen the code already sent. */
export const stillWaiting = (pending: PendingSignup | null, submitted: string): boolean =>
  pending !== null && pending.submitted === submitted && pending.expiresAt > Date.now();
