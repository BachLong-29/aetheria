'use client';

import { useTranslations } from 'next-intl';

import { passwordChecks } from '@/libs/validations/password';
import { cn } from '@/libs/utils';

const RULES = ['length', 'upper', 'digit'] as const;

/** The password rules, each lighting up as it is met. */
export function PasswordRules({ password }: { password: string }) {
  const t = useTranslations('auth.passwordRules');
  const met = passwordChecks(password);

  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
      {RULES.map((rule) => (
        <li
          key={rule}
          className={cn(
            'flex items-center gap-1 transition-colors',
            met[rule] ? 'text-[var(--mint)]' : 'text-[var(--text-lo)]',
          )}
        >
          <span aria-hidden>{met[rule] ? '✓' : '○'}</span>
          {t(rule)}
        </li>
      ))}
    </ul>
  );
}
