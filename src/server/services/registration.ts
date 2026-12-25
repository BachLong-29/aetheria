import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

/**
 * Sign-up in two steps: `start` mails a six-digit code, `verify` creates the account. No user
 * exists before the code is typed back. Storage and mail are passed in (see
 * `registration-deps.ts`), so the rules here can be tested without either.
 */

export const CODE_TTL_MS = 10 * 60_000;
export const RESEND_COOLDOWN_MS = 60_000;
export const MAX_ATTEMPTS = 5;

const HOUR_MS = 60 * 60_000;
const START_PER_IP = 5;
const MAILS_PER_ADDRESS = 3;
/** So one source cannot use up the day's quota for everyone. */
const MAILS_PER_IP_PER_DAY = 20;
/** Kept under what Gmail allows in a day. */
const MAILS_PER_DAY = 200;

export type MailLocale = 'en' | 'vi' | 'th';

export type RegistrationErrorCode =
  | 'invalid_code'
  | 'code_expired'
  | 'too_many_attempts'
  | 'too_many_requests'
  | 'email_taken'
  | 'mail_unavailable';

const STATUS: Record<RegistrationErrorCode, number> = {
  invalid_code: 400,
  code_expired: 410,
  too_many_attempts: 429,
  too_many_requests: 429,
  email_taken: 409,
  mail_unavailable: 503,
};

export class RegistrationError extends Error {
  readonly status: number;
  constructor(readonly code: RegistrationErrorCode) {
    super(code);
    this.status = STATUS[code];
  }
}

export interface PendingRecord {
  id: string;
  email: string;
  name: string;
  locale: MailLocale;
  /** Both absent when the email already has an account: no code can ever match. */
  passwordHash?: string;
  codeHash?: string;
  codeExpiresAt: number;
  lastSentAt: number;
  attempts: number;
}

export interface RegisteredUser {
  id: string;
  email: string;
  name: string;
}

export interface RegistrationDeps {
  now: () => number;
  /** Keys the code hashes, so a leaked database cannot be matched against all million codes. */
  secret: string;
  hashPassword: (password: string) => Promise<string>;
  /** Counts one hit on `key`; false once `max` are already used in the window. */
  limit: (key: string, max: number, windowMs: number) => Promise<boolean>;
  mailer: {
    isConfigured: () => boolean;
    sendCode: (to: string, code: string, locale: MailLocale) => Promise<void>;
    sendAlreadyRegistered: (to: string, locale: MailLocale) => Promise<void>;
  };
  users: {
    exists: (email: string) => Promise<boolean>;
    /** Null when the email was taken meanwhile. */
    create: (input: {
      email: string;
      name: string;
      password: string;
    }) => Promise<RegisteredUser | null>;
  };
  pendings: {
    newId: () => string;
    create: (record: PendingRecord) => Promise<void>;
    find: (id: string) => Promise<PendingRecord | null>;
    /** Atomically uses up one try. Null when none are left. */
    claimAttempt: (id: string, max: number) => Promise<PendingRecord | null>;
    /** Atomically applies `patch` and resets the tries, only if the last mail is old enough. */
    claimSend: (
      id: string,
      sentBefore: number,
      patch: Pick<PendingRecord, 'codeHash' | 'codeExpiresAt' | 'lastSentAt'>,
    ) => Promise<boolean>;
    remove: (id: string) => Promise<void>;
  };
}

export interface StartResult {
  registrationId: string;
  /** Seconds. */
  resendAfter: number;
  expiresIn: number;
}

/** The mailbox a Gmail alias lands in, so the per-address limit cannot be walked around. */
function mailbox(email: string): string {
  const [local = '', domain = ''] = email.split('@');
  if (domain !== 'gmail.com' && domain !== 'googlemail.com') return email;
  return `${local.split('+')[0]?.replaceAll('.', '')}@gmail.com`;
}

export function createRegistration(deps: RegistrationDeps) {
  const newCode = () => String(randomInt(0, 1_000_000)).padStart(6, '0');
  const hashCode = (id: string, code: string) =>
    createHmac('sha256', deps.secret).update(`${id}:${code}`).digest('hex');

  async function spendMail(email: string, ip: string) {
    const allowed =
      (await deps.limit(`register-mail-ip-day:${ip}`, MAILS_PER_IP_PER_DAY, 24 * HOUR_MS)) &&
      (await deps.limit(`register-mail:${mailbox(email)}`, MAILS_PER_ADDRESS, HOUR_MS)) &&
      (await deps.limit('register-mail:all', MAILS_PER_DAY, 24 * HOUR_MS));
    if (!allowed) throw new RegistrationError('too_many_requests');
  }

  async function send(record: PendingRecord, code: string | null) {
    try {
      if (code) await deps.mailer.sendCode(record.email, code, record.locale);
      else await deps.mailer.sendAlreadyRegistered(record.email, record.locale);
    } catch (err) {
      console.error('[register] cannot send mail', err);
      throw new RegistrationError('mail_unavailable');
    }
  }

  const answer = (registrationId: string): StartResult => ({
    registrationId,
    resendAfter: RESEND_COOLDOWN_MS / 1000,
    expiresIn: CODE_TTL_MS / 1000,
  });

  return {
    async start(input: {
      name: string;
      email: string;
      password: string;
      locale: MailLocale;
      ip: string;
    }): Promise<StartResult> {
      if (!deps.mailer.isConfigured()) throw new RegistrationError('mail_unavailable');
      if (!(await deps.limit(`register-start:${input.ip}`, START_PER_IP, HOUR_MS))) {
        throw new RegistrationError('too_many_requests');
      }

      const email = input.email.trim().toLowerCase();
      await spendMail(email, input.ip);

      // Hashed either way, so a taken email does not answer faster than a free one.
      const passwordHash = await deps.hashPassword(input.password);
      const taken = await deps.users.exists(email);
      const id = deps.pendings.newId();
      const code = taken ? null : newCode();
      const record: PendingRecord = {
        id,
        email,
        name: input.name,
        locale: input.locale,
        ...(code ? { passwordHash, codeHash: hashCode(id, code) } : {}),
        codeExpiresAt: deps.now() + CODE_TTL_MS,
        lastSentAt: deps.now(),
        attempts: 0,
      };

      await deps.pendings.create(record);
      try {
        await send(record, code);
      } catch (err) {
        await deps.pendings.remove(id);
        throw err;
      }
      return answer(id);
    },

    async resend(registrationId: string, ip: string): Promise<StartResult> {
      const record = await deps.pendings.find(registrationId);
      if (!record) throw new RegistrationError('code_expired');
      if (record.lastSentAt > deps.now() - RESEND_COOLDOWN_MS) {
        throw new RegistrationError('too_many_requests');
      }
      await spendMail(record.email, ip);

      const code = record.passwordHash ? newCode() : null;
      const claimed = await deps.pendings.claimSend(record.id, deps.now() - RESEND_COOLDOWN_MS, {
        codeHash: code ? hashCode(record.id, code) : undefined,
        codeExpiresAt: deps.now() + CODE_TTL_MS,
        lastSentAt: deps.now(),
      });
      if (!claimed) throw new RegistrationError('too_many_requests');
      await send(record, code);
      return answer(record.id);
    },

    async verify(registrationId: string, code: string): Promise<RegisteredUser> {
      const record = await deps.pendings.claimAttempt(registrationId, MAX_ATTEMPTS);
      if (!record) {
        const existing = await deps.pendings.find(registrationId);
        throw new RegistrationError(existing ? 'too_many_attempts' : 'code_expired');
      }
      if (record.codeExpiresAt < deps.now()) throw new RegistrationError('code_expired');

      const given = Buffer.from(hashCode(record.id, code));
      const expected = Buffer.from(record.codeHash ?? '');
      if (
        !record.passwordHash ||
        given.length !== expected.length ||
        !timingSafeEqual(given, expected)
      ) {
        throw new RegistrationError('invalid_code');
      }

      const user = await deps.users.create({
        email: record.email,
        name: record.name,
        password: record.passwordHash,
      });
      await deps.pendings.remove(record.id);
      if (!user) throw new RegistrationError('email_taken');
      return user;
    },
  };
}
