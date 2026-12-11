import type { ReactNode } from 'react';

import { cn } from '@/libs/utils';

export function StepShell({
  title,
  hint,
  children,
}: {
  title: string;
  hint: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="[font-family:var(--f-title)] text-[16px] font-bold tracking-[0.04em] text-[var(--text-hi)]">
          {title}
        </h2>
        <p className="text-[12px] text-[var(--text-lo)]">{hint}</p>
      </div>
      {children}
    </section>
  );
}

export function DayGroup({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--panel)] p-3',
        className,
      )}
    >
      <div className="mb-2 text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--gold)] [font-family:var(--f-title)]">
        {label}
      </div>
      <div className="flex flex-col gap-1.5">{children}</div>
    </div>
  );
}

export const rowBtn =
  'rounded-[var(--r-sm)] border border-[var(--border)] px-2 py-1 text-[11px] text-[var(--text-md)] hover:border-[var(--gold)] hover:text-[var(--text-hi)] transition-colors cursor-pointer';

/** Items grouped by their `YYYY-MM-DD` day, days in order. */
export function groupByDay<T>(items: readonly T[], dateOf: (item: T) => string | undefined) {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const day = dateOf(item);
    if (!day) continue;
    const list = map.get(day) ?? [];
    list.push(item);
    map.set(day, list);
  }
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
}
