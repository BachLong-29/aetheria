'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { dayLabel, shiftDay } from '@/features/dashboard/components/schedule/week-strip';
import { useCategories } from '@/features/dashboard/hooks/useCategories';
import { useCreateTask } from '@/features/dashboard/hooks/useCreateTask';
import { useTasks } from '@/features/dashboard/hooks/useTasks';
import { cn } from '@/libs/utils';

import {
  copyLastWeek,
  createRows,
  HISTORY_WEEKS,
  lightWeek,
  suggestFromHistory,
  type StarterRow,
} from '../utils/starter';
import { DayGroup, groupByDay, rowBtn, StepShell } from './StepShell';

const LIGHT_LOOK = { color: 'mint', icon: '🌱' } as const;

/**
 * The first step of a week with no task of its own: three ways to get a first outline, each
 * reviewed line by line before anything is created.
 */
export function StartStep({ weekStart, onDone }: { weekStart: string; onDone: () => void }) {
  const t = useTranslations('planWeek');
  const { data: history = [], isLoading } = useTasks(
    shiftDay(weekStart, -7 * HISTORY_WEEKS),
    shiftDay(weekStart, -1),
  );
  const { data: categories = [] } = useCategories();
  const { mutateAsync: createTask } = useCreateTask();

  // The proposal under review, and the keys the user has unticked.
  const [rows, setRows] = useState<StarterRow[] | null>(null);
  const [unticked, setUnticked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [failedCount, setFailedCount] = useState(0);

  const copyRows = copyLastWeek(history, weekStart);
  const suggestRows = suggestFromHistory(history, weekStart);
  const firstCategory = categories[0];

  function review(next: StarterRow[]) {
    setRows(next);
    setUnticked(new Set());
    setFailedCount(0);
  }

  function lightRows(): StarterRow[] {
    if (!firstCategory) return [];
    const titles = t.raw('starter.light.items') as string[];
    return lightWeek(titles, weekStart, { tagId: firstCategory.id, ...LIGHT_LOOK });
  }

  const chosen = (rows ?? []).filter((row) => !unticked.has(row.key) && row.name.trim() !== '');

  async function apply() {
    setBusy(true);
    const failed = await createRows(chosen, (row) =>
      createTask({
        name: row.name.trim(),
        tagId: row.tagId,
        color: row.color,
        icon: row.icon,
        duration: row.duration,
        startDate: row.date,
        ...(row.endDate ? { endDate: row.endDate } : {}),
      }),
    );
    setBusy(false);
    if (failed.length === 0) {
      onDone();
      return;
    }
    // Keep only what did not go through, so trying again cannot make a task twice.
    setFailedCount(failed.length);
    setRows(failed);
    setUnticked(new Set());
  }

  function toggle(key: string) {
    setUnticked((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function rename(key: string, name: string) {
    setRows((prev) => prev?.map((row) => (row.key === key ? { ...row, name } : row)) ?? null);
  }

  if (rows) {
    return (
      <StepShell title={t('starter.preview.title')} hint={t('starter.hint')}>
        {failedCount > 0 && (
          <p role="alert" className="text-[12px] text-[var(--rose)]">
            {t('starter.preview.failed', { count: failedCount })}
          </p>
        )}
        {groupByDay(rows, (row) => row.date).map(([day, dayRows]) => (
          <DayGroup key={day} label={dayLabel(day)}>
            {dayRows.map((row) => (
              <label key={row.key} className="flex items-center gap-2 text-[13px]">
                <input
                  type="checkbox"
                  checked={!unticked.has(row.key)}
                  onChange={() => toggle(row.key)}
                  className="accent-[var(--gold)]"
                />
                <span className="text-[16px]">{row.icon}</span>
                <input
                  type="text"
                  value={row.name}
                  maxLength={100}
                  onChange={(e) => rename(row.key, e.target.value)}
                  className="min-w-0 flex-1 rounded-[var(--r-sm)] border border-[var(--border)] bg-transparent px-2 py-1 text-[var(--text-hi)] outline-none"
                />
                {row.duration !== undefined && (
                  <span className="text-[11px] text-[var(--text-lo)]">{row.duration}′</span>
                )}
              </label>
            ))}
          </DayGroup>
        ))}
        {chosen.length === 0 && (
          <p className="text-[12px] text-[var(--text-lo)]">{t('starter.preview.none')}</p>
        )}
        <div className="flex items-center justify-between gap-2">
          <button type="button" className={rowBtn} disabled={busy} onClick={() => setRows(null)}>
            {t('starter.preview.back')}
          </button>
          <button
            type="button"
            className={cn(rowBtn, 'border-[var(--gold)] text-[var(--gold)]')}
            disabled={busy || chosen.length === 0}
            onClick={apply}
          >
            {busy
              ? t('starter.preview.applying')
              : failedCount > 0
                ? t('starter.preview.retry')
                : t('starter.preview.apply', { count: chosen.length })}
          </button>
        </div>
      </StepShell>
    );
  }

  const options = [
    {
      key: 'copy',
      rows: copyRows,
      disabledNote: t('starter.copy.empty'),
      make: () => copyRows,
    },
    {
      key: 'suggest',
      rows: suggestRows,
      disabledNote: t('starter.suggest.empty'),
      make: () => suggestRows,
    },
    {
      key: 'light',
      rows: firstCategory ? [firstCategory] : [],
      disabledNote: t('starter.light.noCategory'),
      make: lightRows,
    },
  ] as const;

  return (
    <StepShell title={t('starter.title')} hint={t('starter.hint')}>
      {isLoading ? (
        <p className="text-[12px] text-[var(--text-lo)]">…</p>
      ) : (
        <div className="grid gap-2 sm:grid-cols-3">
          {options.map((option) => {
            const enabled = option.rows.length > 0;
            return (
              <button
                key={option.key}
                type="button"
                disabled={!enabled}
                onClick={() => review(option.make())}
                className={cn(
                  'flex flex-col gap-1 rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--panel)] p-3 text-left transition-colors',
                  enabled
                    ? 'cursor-pointer hover:border-[var(--gold)]'
                    : 'cursor-not-allowed opacity-60',
                )}
              >
                <span className="[font-family:var(--f-title)] text-[13px] font-bold text-[var(--text-hi)]">
                  {t(`starter.${option.key}.title`)}
                </span>
                <span className="text-[12px] text-[var(--text-lo)]">
                  {enabled ? t(`starter.${option.key}.body`) : option.disabledNote}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </StepShell>
  );
}
