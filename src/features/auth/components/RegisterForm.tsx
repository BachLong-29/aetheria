'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useForm, useWatch } from 'react-hook-form';

import { useStartRegistration } from '../hooks/useRegister';
import { deadlines, stillWaiting, type PendingSignup } from '../pending-signup';
import { registrationErrorKey } from '../registration-error';
import { registerSchema, type RegisterFormValues } from '../schemas';
import { AuthInput } from './AuthInput';
import { PasswordRules } from './PasswordRules';
import { VerifyCodeStep } from './VerifyCodeStep';

interface RegisterFormProps {
  pending: PendingSignup | null;
  onPending: (pending: PendingSignup | null) => void;
}

export function RegisterForm({ pending, onPending }: RegisterFormProps) {
  const t = useTranslations('auth');

  const { mutate: start, isPending, error } = useStartRegistration();

  const {
    register: field,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: pending ? (JSON.parse(pending.submitted) as RegisterFormValues) : undefined,
  });

  const password = useWatch({ control, name: 'password' }) ?? '';

  const onSubmit = (values: RegisterFormValues) => {
    const submitted = JSON.stringify(values);
    if (pending && stillWaiting(pending, submitted)) {
      onPending({ ...pending, open: true });
      return;
    }
    start(values, {
      onSuccess: ({ registrationId, resendAfter, expiresIn }) =>
        onPending({
          registrationId,
          email: values.email,
          ...deadlines({ resendAfter, expiresIn }),
          submitted,
          open: true,
        }),
    });
  };

  if (pending?.open) {
    return (
      <VerifyCodeStep
        registrationId={pending.registrationId}
        email={pending.email}
        resendAt={pending.resendAt}
        onResent={(times) => onPending({ ...pending, ...times })}
        onBack={() => onPending({ ...pending, open: false })}
      />
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="ap-body">
        <AuthInput
          label={t('name')}
          icon="👤"
          type="text"
          autoComplete="name"
          placeholder="Your name"
          error={errors.name?.message}
          {...field('name')}
        />

        <AuthInput
          label={t('email')}
          icon="✉"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          error={errors.email?.message}
          {...field('email')}
        />

        <AuthInput
          label={t('password')}
          icon="🔑"
          type="password"
          autoComplete="new-password"
          placeholder="••••••••"
          showPasswordToggle
          error={errors.password?.message}
          {...field('password')}
        />
        <PasswordRules password={password} />

        <AuthInput
          label={t('confirmPassword')}
          icon="🔒"
          type="password"
          autoComplete="new-password"
          placeholder="••••••••"
          showPasswordToggle
          error={errors.confirmPassword?.message}
          {...field('confirmPassword')}
        />

        {error && (
          <div className="auth-alert kind-error" role="alert">
            <div className="auth-alert-icon">⚠</div>
            <div className="auth-alert-msg">{t(`errors.${registrationErrorKey(error)}`)}</div>
          </div>
        )}

        <button type="submit" className="auth-primary-btn" disabled={isPending}>
          <span className="auth-pb-ornament">✦</span>
          <span>{isPending ? t('otp.sending') : t('register').toUpperCase()}</span>
          {isPending && <div className="auth-pb-loader" aria-hidden="true" />}
          <div className="auth-pb-shine" aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}
