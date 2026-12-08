'use client';

import type { ReactNode, ChangeEvent } from 'react';
import { cn } from '@/libs/utils';

export interface CheckboxProps {
  children?: ReactNode;
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (checked: boolean) => void;
  disabled?: boolean;
  indeterminate?: boolean;
  name?: string;
  value?: string;
  className?: string;
  /** Accessible name when there is no visible `children` label. */
  ariaLabel?: string;
  /** Circular box instead of the default rounded square. */
  round?: boolean;
}

export function Checkbox({
  children,
  checked,
  defaultChecked,
  onChange,
  disabled,
  indeterminate,
  name,
  value,
  className,
  ariaLabel,
  round,
}: CheckboxProps) {
  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    onChange?.(e.target.checked);
  };

  return (
    <label
      className={cn(
        'inline-flex items-center gap-2 cursor-pointer select-none text-[13px] text-[var(--text-md)]',
        'transition-colors duration-150 hover:text-[var(--text-hi)]',
        disabled && 'opacity-40 cursor-not-allowed',
        className,
      )}
    >
      <input
        type="checkbox"
        className="hidden"
        checked={checked}
        defaultChecked={defaultChecked}
        disabled={disabled}
        name={name}
        value={value}
        aria-label={ariaLabel}
        onChange={handleChange}
      />
      <span
        className={cn(
          'w-[18px] h-[18px] shrink-0 flex items-center justify-center text-[11px]',
          round ? 'rounded-full' : 'rounded-[3px]',
          'border-[1.5px] bg-[var(--bg-2)] transition-all duration-[180ms] [transition-timing-function:var(--ease-spring)]',
          'peer-focus-visible:shadow-[0_0_0_3px_oklch(0.78_0.16_82_/_0.25)]',
          indeterminate
            ? 'bg-[var(--gold)] border-[var(--gold)] text-transparent'
            : checked
              ? 'bg-gradient-to-br from-[var(--gold-fill-2)] to-[var(--gold-fill)] border-[var(--gold-fill)] text-[var(--on-gold-fill)] shadow-[var(--sh-glow-gold)]'
              : 'border-[var(--border-hi)] text-transparent',
        )}
      >
        {indeterminate ? (
          <span className="w-2 h-0.5 bg-[var(--on-gold-fill)] block" />
        ) : checked ? (
          '✓'
        ) : null}
      </span>
      {children}
    </label>
  );
}
