import type { MailLocale } from './registration';

export type Mail = { subject: string; text: string };

const CODE: Record<MailLocale, (code: string) => Mail> = {
  en: (code) => ({
    subject: `${code} is your Aetheria code`,
    text: `Your code is ${code}. It works for 10 minutes.\n\nIf you did not sign up, ignore this mail. Never share this code.`,
  }),
  vi: (code) => ({
    subject: `${code} là mã Aetheria của bạn`,
    text: `Mã của bạn là ${code}. Mã có hiệu lực trong 10 phút.\n\nNếu bạn không đăng ký, hãy bỏ qua mail này. Đừng chia sẻ mã cho ai.`,
  }),
  th: (code) => ({
    subject: `${code} คือรหัส Aetheria ของคุณ`,
    text: `รหัสของคุณคือ ${code} ใช้ได้ภายใน 10 นาที\n\nหากคุณไม่ได้สมัคร โปรดละเว้นอีเมลนี้ และอย่าบอกรหัสนี้กับใคร`,
  }),
};

const ALREADY: Record<MailLocale, Mail> = {
  en: {
    subject: 'You already have an Aetheria account',
    text: 'Someone tried to sign up with this email, which already has an account. If it was you, just sign in. If not, ignore this mail: nothing changed.',
  },
  vi: {
    subject: 'Bạn đã có tài khoản Aetheria',
    text: 'Có người vừa đăng ký bằng email này, trong khi email đã có tài khoản. Nếu là bạn, hãy đăng nhập. Nếu không, hãy bỏ qua mail này: không có gì thay đổi.',
  },
  th: {
    subject: 'คุณมีบัญชี Aetheria อยู่แล้ว',
    text: 'มีคนพยายามสมัครด้วยอีเมลนี้ซึ่งมีบัญชีอยู่แล้ว หากเป็นคุณ โปรดเข้าสู่ระบบ หากไม่ใช่ โปรดละเว้นอีเมลนี้ ไม่มีอะไรเปลี่ยนแปลง',
  },
};

export const codeMail = (code: string, locale: MailLocale): Mail => CODE[locale](code);
export const alreadyRegisteredMail = (locale: MailLocale): Mail => ALREADY[locale];
