'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { Modal, ModalBody, ModalHead } from '@/components/ui/Modal';
import { Switch } from '@/components/ui/Switch';
import { cn } from '@/libs/utils';

import type { ScheduleDisplayOptions } from '../../hooks/useScheduleState';

interface Props {
  display: ScheduleDisplayOptions;
  setDisplay: (next: Partial<ScheduleDisplayOptions>) => void;
  /** Opens the share-agenda dialog; the sheet closes first so the dialog is not drawn under it. */
  onShare: () => void;
}

const ROWS = [
  { key: 'showTasks', glyph: '📋', label: 'tasks' },
  { key: 'showQuests', glyph: '⚡', label: 'quests' },
  { key: 'showHabits', glyph: '✦', label: 'habits' },
  { key: 'showEvents', glyph: '📅', label: 'events' },
] as const;

/**
 * Phone: the schedule's side actions behind one button. A row of four small icons was too much
 * to read, so Share and the four display filters live in a bottom sheet — rows full width, with
 * real labels and real switches.
 *
 * The trigger still tells when something is filtered out (it turns warning-coloured), because
 * that is the one thing a closed sheet must not hide. The Quest Log link is not here: the app's
 * own navigation already reaches it.
 */
export function ScheduleDisplayMenu({ display, setDisplay, onShare }: Props) {
  const t = useTranslations('dashboard');
  const tShare = useTranslations('share');
  const [open, setOpen] = useState(false);

  const hiddenCount = ROWS.filter((row) => !display[row.key]).length;

  const showAll = () =>
    setDisplay({ showTasks: true, showQuests: true, showHabits: true, showEvents: true });

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={t('scheduleView.options')}
        title={hiddenCount > 0 ? t('scheduleView.filtered') : t('scheduleView.options')}
        className={cn(trigger, open && triggerOpen, hiddenCount > 0 && triggerFiltered)}
      >
        ⋯
      </button>

      <Modal open={open} onClose={() => setOpen(false)} maxWidth="520px" bottomSheet closeButton>
        <ModalHead title={t('scheduleView.options')} className="px-3 pb-2 pt-3" />
        <ModalBody className="px-3 py-2">
          <div className="flex flex-col">
            <button
              type="button"
              className={actionRow}
              onClick={() => {
                setOpen(false);
                onShare();
              }}
            >
              <span className="text-[18px]">⇪</span>
              <span>{tShare('title')}</span>
            </button>

            <div className={sectionHead}>{t('scheduleView.display')}</div>
            {ROWS.map((row) => (
              <div key={row.key} className={switchRow}>
                <Switch checked={display[row.key]} onChange={(on) => setDisplay({ [row.key]: on })}>
                  <span className="text-[14px] text-[var(--text-hi)]">
                    {row.glyph} {t(`scheduleView.${row.label}`)}
                  </span>
                </Switch>
              </div>
            ))}

            {hiddenCount > 0 && (
              <button type="button" className={showAllBtn} onClick={showAll}>
                ⚠ {t('scheduleView.showAll')} ({hiddenCount})
              </button>
            )}
          </div>
        </ModalBody>
      </Modal>
    </>
  );
}

// Matches the "+ New" button's height beside it.
const trigger = cn(
  'flex items-center justify-center rounded border border-[var(--border)] bg-[var(--panel2)]',
  'h-8 w-8 text-[15px] leading-none text-[var(--text-mid)] cursor-pointer transition-colors',
  'hover:text-[var(--text-hi)]',
);
const triggerOpen = 'border-[var(--gold)] text-[var(--gold)]';
/** The trigger shows no filter state of its own, so this colour is the sign that something is hidden. */
const triggerFiltered = 'border-[var(--warning)] text-[var(--warning)]';

const actionRow = cn(
  'flex min-h-[44px] w-full items-center gap-3 rounded-[var(--r-md)] text-left',
  'text-[14px] text-[var(--text-hi)] cursor-pointer transition-colors hover:bg-[var(--panel2)]',
);
const sectionHead =
  'mt-2 pb-1 text-[10px] font-bold tracking-[0.18em] uppercase text-[var(--text-dim)] font-[var(--font-title)]';
const switchRow = 'flex min-h-[44px] items-center';
const showAllBtn = cn(
  'mt-2 w-full rounded-[var(--r-sm)] border border-[var(--warning)] px-3 py-2',
  'text-[11px] font-bold tracking-[0.08em] uppercase font-[var(--font-title)]',
  'bg-[var(--warning)]/10 text-[var(--warning)] cursor-pointer transition-colors hover:bg-[var(--warning)]/20',
);
