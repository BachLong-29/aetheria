import type { ReactNode } from 'react';

import { formatAmountInput, toAmountDigits } from '../utils';

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--text-lo)] [font-family:var(--f-title)]">
        {label}
      </span>
      {children}
    </div>
  );
}

export const inputClass =
  'w-full rounded-[var(--r-sm)] border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-[13px] text-[var(--text-hi)] focus:border-[var(--gold)]';

/** A whole-đồng amount, typed with thousands separators. */
export function AmountInput({
  value,
  onChange,
  label,
  autoFocus,
}: {
  value: string;
  onChange: (digits: string) => void;
  label: string;
  autoFocus?: boolean;
}) {
  return (
    <input
      className={inputClass}
      type="text"
      inputMode="numeric"
      aria-label={label}
      autoFocus={autoFocus}
      value={formatAmountInput(value)}
      onChange={(e) => onChange(toAmountDigits(e.target.value).slice(0, 12))}
      placeholder="0"
    />
  );
}

/** "YYYY-MM-DD" ⇄ the local Date the picker works with. */
export const fromDay = (day: string) => new Date(`${day}T00:00:00`);
export const toDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
