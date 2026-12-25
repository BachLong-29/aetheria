'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';

import { useResendCode, useVerifyRegistration } from '../hooks/useRegister';
import { deadlines } from '../pending-signup';
import { registrationErrorKey } from '../registration-error';
import { AuthInput } from './AuthInput';

interface VerifyCodeStepProps {
  registrationId: string;
  email: string;
  /** When another code can be asked for, epoch ms. */
  resendAt: number;
  onResent: (times: { resendAt: number; expiresAt: number }) => void;
  onBack: () => void;
}

export function VerifyCodeStep({
  registrationId,
  email,
  resendAt,
  onResent,
  onBack,
}: VerifyCodeStepProps) {
  const t = useTranslations('auth');
  const [code, setCode] = useState('');
  const secondsLeft = () => Math.max(0, Math.ceil((resendAt - Date.now()) / 1000));
  const [wait, setWait] = useState(secondsLeft);
  const verify = useVerifyRegistration();
  const resend = useResendCode();

  useEffect(() => {
    const tick = () => setWait(Math.max(0, Math.ceil((resendAt - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [resendAt]);

  const failure = verify.error ?? resend.error;
  const complete = code.length === 6;

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!complete || verify.isPending) return;
    resend.reset();
    verify.mutate({ registrationId, code });
  };

  const sendAgain = () => {
    verify.reset();
    resend.mutate(registrationId, {
      onSuccess: (result) => {
        setCode('');
        onResent(deadlines(result));
      },
    });
  };

  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="ap-body">
        <div className="text-center">
          <p className="[font-family:var(--f-title)] text-[15px] text-[var(--text-hi)]">
            {t('otp.title')}
          </p>
          <p className="mt-1 break-words text-[12px] text-[var(--text-md)]">
            {t('otp.sentTo', { email })}
          </p>
        </div>

        <AuthInput
          label={t('otp.code')}
          icon="✦"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="••••••"
          maxLength={6}
          autoFocus
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
        />

        {failure && (
          <div className="auth-alert kind-error" role="alert">
            <div className="auth-alert-icon">⚠</div>
            <div className="auth-alert-msg">{t(`errors.${registrationErrorKey(failure)}`)}</div>
          </div>
        )}

        <button type="submit" className="auth-primary-btn" disabled={!complete || verify.isPending}>
          <span className="auth-pb-ornament">✦</span>
          <span>{verify.isPending ? t('otp.verifying') : t('otp.verify')}</span>
          {verify.isPending && <div className="auth-pb-loader" aria-hidden="true" />}
          <div className="auth-pb-shine" aria-hidden="true" />
        </button>

        <div className="row-between">
          <button type="button" className="auth-link-btn" onClick={onBack}>
            {t('otp.back')}
          </button>
          <button
            type="button"
            className="auth-link-btn disabled:opacity-50"
            disabled={wait > 0 || resend.isPending}
            onClick={sendAgain}
          >
            {wait > 0 ? t('otp.resendIn', { seconds: wait }) : t('otp.resend')}
          </button>
        </div>
      </div>
    </form>
  );
}
