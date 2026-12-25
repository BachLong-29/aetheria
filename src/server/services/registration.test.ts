import { createRegistration, RegistrationError } from './registration';
import type { PendingRecord, RegistrationDeps } from './registration';

function setup() {
  const pendings = new Map<string, PendingRecord>();
  const users = new Map<string, { name: string; password: string }>();
  const mails: { to: string; code?: string }[] = [];
  const hits = new Map<string, number>();
  const state = { now: 1_000_000, configured: true, mailFails: false, next: 0 };

  const deps: RegistrationDeps = {
    now: () => state.now,
    secret: 's'.repeat(32),
    hashPassword: async (p) => `hashed:${p}`,
    limit: async (key, max) => {
      const count = (hits.get(key) ?? 0) + 1;
      hits.set(key, count);
      return count <= max;
    },
    mailer: {
      isConfigured: () => state.configured,
      sendCode: async (to, code) => {
        if (state.mailFails) throw new Error('smtp down');
        mails.push({ to, code });
      },
      sendAlreadyRegistered: async (to) => {
        mails.push({ to });
      },
    },
    users: {
      exists: async (email) => users.has(email),
      create: async ({ email, name, password }) => {
        if (users.has(email)) return null;
        users.set(email, { name, password });
        return { id: email, email, name };
      },
    },
    pendings: {
      newId: () => `id${(state.next += 1)}`,
      create: async (r) => {
        pendings.set(r.id, { ...r });
      },
      find: async (id) => {
        const r = pendings.get(id);
        return r ? { ...r } : null;
      },
      claimAttempt: async (id, max) => {
        const r = pendings.get(id);
        if (!r || r.attempts >= max) return null;
        r.attempts += 1;
        return { ...r };
      },
      claimSend: async (id, sentBefore, patch) => {
        const r = pendings.get(id);
        if (!r || r.lastSentAt > sentBefore) return false;
        Object.assign(r, patch, { attempts: 0 });
        return true;
      },
      remove: async (id) => {
        pendings.delete(id);
      },
    },
  };
  /** Empties the hourly windows; the daily ones stay. */
  const newHour = () => {
    for (const key of hits.keys())
      if (!key.includes('day') && !key.endsWith(':all')) hits.delete(key);
  };
  return { service: createRegistration(deps), pendings, users, mails, state, newHour };
}

const input = {
  name: 'Ann',
  email: 'Ann@Example.com',
  password: 'Secret123',
  locale: 'en' as const,
  ip: '1.1.1.1',
};

const failsWith = async (work: Promise<unknown>, code: string) => {
  await expect(work).rejects.toBeInstanceOf(RegistrationError);
  await work.catch((e: RegistrationError) => expect(e.code).toBe(code));
};

const wrong = (code: string) => (code === '000000' ? '111111' : '000000');

describe('registration', () => {
  it('creates no user until the right code is given', async () => {
    const t = setup();
    const { registrationId } = await t.service.start(input);
    expect(t.users.size).toBe(0);
    expect(t.mails[0]?.to).toBe('ann@example.com');
    expect(t.mails[0]?.code).toMatch(/^\d{6}$/);

    const user = await t.service.verify(registrationId, t.mails[0]!.code!);
    expect(user.email).toBe('ann@example.com');
    expect(t.users.get('ann@example.com')?.password).toBe('hashed:Secret123');
    expect(t.pendings.size).toBe(0);
  });

  it('stores neither the password nor the code in clear', async () => {
    const t = setup();
    await t.service.start(input);
    const saved = JSON.stringify([...t.pendings.values()]);
    expect(saved).not.toContain('"Secret123"');
    expect(saved).not.toContain(t.mails[0]!.code!);
  });

  it('rejects a wrong code, then locks after five tries', async () => {
    const t = setup();
    const { registrationId } = await t.service.start(input);
    const code = t.mails[0]!.code!;
    for (let i = 0; i < 5; i++) {
      await failsWith(t.service.verify(registrationId, wrong(code)), 'invalid_code');
    }
    await failsWith(t.service.verify(registrationId, code), 'too_many_attempts');
    expect(t.users.size).toBe(0);
  });

  it('rejects a code older than ten minutes', async () => {
    const t = setup();
    const { registrationId } = await t.service.start(input);
    t.state.now += 10 * 60_000 + 1;
    await failsWith(t.service.verify(registrationId, t.mails[0]!.code!), 'code_expired');
  });

  it('keeps each start apart, so another person cannot slip in their password', async () => {
    const t = setup();
    const mine = await t.service.start(input);
    const theirs = await t.service.start({ ...input, password: 'Attacker1' });
    const myCode = t.mails[0]!.code!;
    if (myCode !== t.mails[1]!.code) {
      await failsWith(t.service.verify(theirs.registrationId, myCode), 'invalid_code');
    }
    await t.service.verify(mine.registrationId, myCode);
    expect(t.users.get('ann@example.com')?.password).toBe('hashed:Secret123');
  });

  it('answers the same for a taken email and mails a notice instead of a code', async () => {
    const t = setup();
    t.users.set('ann@example.com', { name: 'Ann', password: 'x' });
    const result = await t.service.start(input);
    expect(Object.keys(result).sort()).toEqual(['expiresIn', 'registrationId', 'resendAfter']);
    expect(t.mails).toEqual([{ to: 'ann@example.com' }]);
    await failsWith(t.service.verify(result.registrationId, '123456'), 'invalid_code');
  });

  it('makes a resend wait a minute, then only the new code works', async () => {
    const t = setup();
    const { registrationId } = await t.service.start(input);
    await failsWith(t.service.resend(registrationId, input.ip), 'too_many_requests');
    t.state.now += 60_000;
    await t.service.resend(registrationId, input.ip);
    const [first, second] = [t.mails[0]!.code!, t.mails[1]!.code!];
    if (first !== second) await failsWith(t.service.verify(registrationId, first), 'invalid_code');
    await expect(t.service.verify(registrationId, second)).resolves.toBeTruthy();
  });

  it('allows three mails an hour to one address', async () => {
    const t = setup();
    for (let i = 0; i < 3; i++) await t.service.start(input);
    await failsWith(t.service.start(input), 'too_many_requests');
    expect(t.mails).toHaveLength(3);
  });

  it('allows five starts an hour from one IP', async () => {
    const t = setup();
    for (let i = 0; i < 5; i++) await t.service.start({ ...input, email: `u${i}@a.com` });
    await failsWith(t.service.start({ ...input, email: 'u9@a.com' }), 'too_many_requests');
  });

  it('refuses without mail settings, and keeps nothing when sending fails', async () => {
    const t = setup();
    t.state.configured = false;
    await failsWith(t.service.start(input), 'mail_unavailable');
    t.state.configured = true;
    t.state.mailFails = true;
    await failsWith(t.service.start(input), 'mail_unavailable');
    expect(t.pendings.size).toBe(0);
    expect(t.users.size).toBe(0);
  });

  it('reports an email taken between start and verify', async () => {
    const t = setup();
    const { registrationId } = await t.service.start(input);
    t.users.set('ann@example.com', { name: 'Other', password: 'x' });
    await failsWith(t.service.verify(registrationId, t.mails[0]!.code!), 'email_taken');
  });

  it('caps the mail one IP can cause in a day, resends included', async () => {
    const t = setup();
    const ids: string[] = [];
    for (let i = 0; i < 5; i++) {
      ids.push((await t.service.start({ ...input, email: `u${i}@a.com` })).registrationId);
    }
    for (let round = 0; round < 2; round++) {
      t.state.now += 60_000;
      for (const id of ids) await t.service.resend(id, input.ip);
    }
    expect(t.mails).toHaveLength(15);
    // A fresh hour for everything but the daily count.
    t.newHour();
    for (let i = 5; i < 10; i++) await t.service.start({ ...input, email: `u${i}@a.com` });
    t.newHour();
    await failsWith(t.service.start({ ...input, email: 'u10@a.com' }), 'too_many_requests');
    expect(t.mails).toHaveLength(20);
  });

  it('counts Gmail aliases as one mailbox', async () => {
    const t = setup();
    for (const email of ['ann@gmail.com', 'a.n.n@gmail.com', 'ann+1@gmail.com']) {
      await t.service.start({ ...input, email });
    }
    await failsWith(t.service.start({ ...input, email: 'an.n+2@gmail.com' }), 'too_many_requests');
  });
});
