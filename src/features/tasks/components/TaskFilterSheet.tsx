'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { Modal, ModalBody, ModalHead } from '@/components/ui/Modal';
import { DatePicker } from '@/components/ui/DatePicker';
import { cn } from '@/libs/utils';

import {
  EMPTY_RANGE,
  isRangeEmpty,
  matchPreset,
  presetRange,
  withFrom,
  withTo,
  type DateRange,
  type RangePreset,
} from '../utils/date-range';
import { parseLocalDate, toLocalDate } from '../utils/date.utils';
import { OLD_TASK_MONTHS } from '../utils/old-tasks';

// Colour cycled by category index (API categories have no colour field).
const CHIP_COLORS = [
  'var(--gold)',
  'var(--mint)',
  'var(--violet)',
  'var(--cyan)',
  'var(--rose)',
  'var(--amber)',
  'var(--blue)',
];

interface Props {
  categories: { id: string; name: string }[];
  /** Category id, or `'all'`. */
  filterCat: string;
  onFilterCat: (id: string) => void;
  /** Start-date window; either end may be open. */
  startRange: DateRange;
  onStartRange: (range: DateRange) => void;
}

/**
 * The task list's filters in one place: realm (category) and a start-date range, with quick
 * chips for this week, this month and older than 3 months.
 * A bottom sheet on phones, a centred modal from `sm` up. Changes apply as they are made.
 */
export function TaskFilterSheet({
  categories,
  filterCat,
  onFilterCat,
  startRange,
  onStartRange,
}: Props) {
  const t = useTranslations('tasks');
  const [open, setOpen] = useState(false);

  const realm = categories.find((c) => c.id === filterCat);
  const today = new Date();
  const activePreset = matchPreset(startRange, today);
  const hasRange = !isRangeEmpty(startRange);
  const activeCount = (realm ? 1 : 0) + (hasRange ? 1 : 0);
  const rangeLabel = activePreset
    ? t(PRESET_LABEL[activePreset], { months: OLD_TASK_MONTHS })
    : `${startRange.from ?? '…'} → ${startRange.to ?? '…'}`;
  const summary = [realm?.name, hasRange ? rangeLabel : null].filter(Boolean).join(' · ');

  function reset() {
    onFilterCat('all');
    onStartRange(EMPTY_RANGE);
  }

  function togglePreset(preset: RangePreset) {
    onStartRange(activePreset === preset ? EMPTY_RANGE : presetRange(preset, today));
  }

  const asDate = (key: string | null) => (key ? parseLocalDate(key) : null);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={cn(trigger, activeCount > 0 && triggerActive)}
      >
        <span aria-hidden>⚲</span> {t('pageHeader.filter')}
        {activeCount > 0 && <span className={badge}>{activeCount}</span>}
      </button>
      {summary && (
        <span className="hidden sm:block max-w-[260px] truncate text-[9px] text-[var(--text-lo)]">
          {summary}
        </span>
      )}

      <Modal open={open} onClose={() => setOpen(false)} maxWidth="480px" bottomSheet closeButton>
        <ModalHead title={t('pageHeader.filterTitle')} className="px-3 pb-2 pt-3" />
        <ModalBody className="px-3 py-2">
          <div className={sectionHead}>{t('pageHeader.realm')}</div>
          <div className="flex flex-wrap gap-2 pb-3">
            <RealmChip active={filterCat === 'all'} onClick={() => onFilterCat('all')}>
              {t('pageHeader.all')}
            </RealmChip>
            {categories.map((c, i) => (
              <RealmChip
                key={c.id}
                active={filterCat === c.id}
                color={CHIP_COLORS[i % CHIP_COLORS.length]}
                onClick={() => onFilterCat(filterCat === c.id ? 'all' : c.id)}
              >
                {c.name}
              </RealmChip>
            ))}
          </div>

          <div className="border-t border-[var(--border)] pt-3">
            <div className={sectionHead}>{t('pageHeader.startDate')}</div>
            <div className="flex flex-wrap gap-2 pb-3">
              {(['thisWeek', 'thisMonth', 'older'] as const).map((preset) => (
                <RealmChip
                  key={preset}
                  active={activePreset === preset}
                  onClick={() => togglePreset(preset)}
                >
                  {t(PRESET_LABEL[preset], { months: OLD_TASK_MONTHS })}
                </RealmChip>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3 pb-1">
              <DatePicker
                label={t('pageHeader.rangeFrom')}
                placeholder={t('pageHeader.anyDate')}
                value={asDate(startRange.from)}
                maxDate={asDate(startRange.to) ?? undefined}
                onChange={(d) => onStartRange(withFrom(startRange, toLocalDate(d)))}
                onClear={() => onStartRange(withFrom(startRange, null))}
              />
              <DatePicker
                label={t('pageHeader.rangeTo')}
                placeholder={t('pageHeader.anyDate')}
                value={asDate(startRange.to)}
                minDate={asDate(startRange.from) ?? undefined}
                onChange={(d) => onStartRange(withTo(startRange, toLocalDate(d)))}
                onClear={() => onStartRange(withTo(startRange, null))}
              />
            </div>
          </div>

          {activeCount > 0 && (
            <button type="button" className={resetBtn} onClick={reset}>
              {t('pageHeader.resetFilters')} ({activeCount})
            </button>
          )}
        </ModalBody>
      </Modal>
    </>
  );
}

const PRESET_LABEL = {
  thisWeek: 'pageHeader.thisWeek',
  thisMonth: 'pageHeader.thisMonth',
  older: 'taskAllView.bulk.olderThan',
} as const satisfies Record<RangePreset, string>;

function RealmChip({
  active,
  color,
  onClick,
  children,
}: {
  active: boolean;
  color?: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(chip, active && chipActive)}
      style={active && color ? { borderColor: color, color } : undefined}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

const trigger = cn(
  'flex items-center gap-1.5 rounded-[var(--r-sm)] border border-[var(--border)] bg-[var(--panel2)]',
  'px-2.5 py-1 text-[9px] font-bold font-[var(--font-title)] tracking-[0.08em] uppercase',
  'text-[var(--text-mid)] cursor-pointer transition-colors hover:text-[var(--text-hi)]',
);
const triggerActive =
  '!border-[oklch(0.74_0.17_85_/_0.5)] !text-[var(--gold)] !bg-[oklch(0.74_0.17_85_/_0.08)]';
const badge =
  'rounded-full bg-[var(--gold)] px-1.5 text-[8px] leading-[14px] font-black text-[var(--bg)]';
const sectionHead =
  'pb-2 text-[10px] font-bold tracking-[0.18em] uppercase text-[var(--text-dim)] font-[var(--font-title)]';
const chip = cn(
  'min-h-[36px] rounded-[var(--r-sm)] border border-[var(--border)] px-3 text-[12px]',
  'text-[var(--text-mid)] cursor-pointer transition-colors hover:text-[var(--text-hi)]',
);
const chipActive =
  '!border-[oklch(0.74_0.17_85_/_0.5)] !text-[var(--gold)] !bg-[oklch(0.74_0.17_85_/_0.08)]';
const resetBtn = cn(
  'mt-2 w-full rounded-[var(--r-sm)] border border-[var(--border)] px-3 py-2',
  'text-[11px] font-bold tracking-[0.08em] uppercase font-[var(--font-title)]',
  'text-[var(--text-mid)] cursor-pointer transition-colors hover:text-[var(--text-hi)]',
);
