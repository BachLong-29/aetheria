import nodemailer from 'nodemailer';

import { alreadyRegisteredMail, codeMail, type Mail } from './register-mail';
import type { RegistrationDeps } from './registration';

/**
 * Mail over SMTP — Gmail with an App Password by default. `SMTP_HOST` / `SMTP_PORT` point it
 * somewhere else without a code change.
 */
async function send(to: string, mail: Mail) {
  const port = Number(process.env.SMTP_PORT ?? 465);
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST ?? 'smtp.gmail.com',
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    connectionTimeout: 10_000,
    socketTimeout: 15_000,
  });
  await transport.sendMail({ from: `Aetheria <${process.env.SMTP_USER}>`, to, ...mail });
}

export const mailer: RegistrationDeps['mailer'] = {
  isConfigured: () => Boolean(process.env.SMTP_USER && process.env.SMTP_PASS),
  sendCode: (to, code, locale) => send(to, codeMail(code, locale)),
  sendAlreadyRegistered: (to, locale) => send(to, alreadyRegisteredMail(locale)),
};
