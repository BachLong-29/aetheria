'use client';

import { useId, type ReactNode } from 'react';

import { motion, useReducedMotion } from 'framer-motion';

import { Link } from '@/i18n/navigation';
import { cn } from '@/libs/utils';

export interface Tab {
  key: string;
  label: ReactNode;
  /** Drawn before the label (underline variant). */
  icon?: ReactNode;
  /** A count beside the label; nothing is drawn for 0 (underline variant). */
  badge?: number;
  disabled?: boolean;
  /** Makes the tab a link to a page (underline variant); `onChange` is not needed then. */
  href?: string;
}

export interface TabsProps {
  tabs: Tab[];
  activeKey?: string;
  onChange?: (key: string) => void;
  variant?: 'underline' | 'pill';
  className?: string;
}

export function Tabs({ tabs, activeKey, onChange, variant = 'underline', className }: TabsProps) {
  // Each instance slides its own bar: a shared id would fly it between two tab rows.
  const barId = useId();
  const reducedMotion = useReducedMotion();

  if (variant === 'pill') {
    return (
      <div
        className={cn(
          'inline-flex bg-[var(--bg-2)] border border-[var(--border)] rounded-full p-1',
          className,
        )}
      >
        {tabs.map((tab) => {
          const active = tab.key === activeKey;
          return (
            <button
              key={tab.key}
              type="button"
              disabled={tab.disabled}
              onClick={() => onChange?.(tab.key)}
              className={cn(
                'rounded-full px-4 py-1.5 [font-family:var(--f-title)] text-[13px] tracking-[0.1em] uppercase',
                'transition-all duration-[180ms] [transition-timing-function:var(--ease-out)]',
                active
                  ? 'bg-gradient-to-br from-[var(--gold-fill-2)] to-[var(--gold-fill)] text-[var(--on-gold-fill)] shadow-[var(--sh-glow-gold)]'
                  : 'text-[var(--text-md)] hover:text-[var(--text-hi)]',
                tab.disabled && 'opacity-40 cursor-not-allowed',
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className={cn('flex gap-1 border-b border-[var(--border)]', className)}>
      {tabs.map((tab) => {
        const active = tab.key === activeKey;
        const itemClass = cn(
          'relative flex shrink-0 cursor-pointer items-center gap-1.5 no-underline whitespace-nowrap border-none bg-transparent px-3 py-2.5',
          '[font-family:var(--f-title)] text-[11px] font-semibold uppercase tracking-[0.1em]',
          'transition-colors duration-200',
          active ? 'text-[var(--gold)]' : 'text-[var(--text-md)] hover:text-[var(--text-hi)]',
          tab.disabled && 'cursor-not-allowed opacity-40',
        );
        const content = (
          <>
            {tab.icon}
            {tab.label}
            {!!tab.badge && (
              <span className="min-w-4 rounded-full bg-[var(--gold-fill)] px-1 text-center text-[10px] leading-4 text-[var(--on-gold-fill)]">
                {tab.badge}
              </span>
            )}
            {active && (
              <motion.span
                aria-hidden
                layoutId={barId}
                transition={
                  reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 40 }
                }
                className="absolute inset-x-2 bottom-0 h-[3px] rounded-full bg-[var(--gold-fill)] shadow-[0_0_8px_var(--gold-glow)]"
              />
            )}
          </>
        );
        if (tab.href && !tab.disabled) {
          return (
            <Link
              key={tab.key}
              href={tab.href}
              aria-current={active ? 'page' : undefined}
              className={itemClass}
            >
              {content}
            </Link>
          );
        }
        return (
          <button
            key={tab.key}
            type="button"
            disabled={tab.disabled}
            aria-current={active ? 'page' : undefined}
            onClick={() => onChange?.(tab.key)}
            className={itemClass}
          >
            {content}
          </button>
        );
      })}
    </div>
  );
}
