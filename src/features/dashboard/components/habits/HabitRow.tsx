'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { Icon } from '@/components/common/Icon';
import { PeekChip, PeekSheet, type PeekAction } from '@/components/ui';
import { cn } from '@/libs/utils';

import { HABIT_COLORS } from '../../constants';
import type { Habit, HabitColor } from '../../types';
import { buildScheduleText } from './habit-text';

interface Props {
  habit: Habit;
  tagLabel: string;
  isToday?: boolean;
  todayDone?: boolean;
  activateLabel: string;
  inactivateLabel: string;
  onEdit: (habit: Habit) => void;
  onDelete: (id: string) => void;
  onToggleActive: (habit: Habit) => void;
}

/**
 * A habit on a phone, as the app draws it: the habit's colour tinted over the card, the icon at the
 * top-left, "Category · Mo 08:00" over the name. No buttons on the row — a tap opens a `PeekSheet`
 * with the details and the actions (edit, pause or resume, delete), as the app's Quest Peek does.
 */
export function HabitRow({
  habit,
  tagLabel,
  isToday,
  todayDone,
  activateLabel,
  inactivateLabel,
  onEdit,
  onDelete,
  onToggleActive,
}: Props) {
  const t = useTranslations('dashboard.habitPeek');
  const [open, setOpen] = useState(false);

  const accent = HABIT_COLORS[habit.color as HabitColor]?.value ?? HABIT_COLORS.gold.value;
  const scheduleText = buildScheduleText(habit);

  // Close first, then hand over: the editor and the delete confirmation are modals of their own.
  const then = (run: () => void) => () => {
    setOpen(false);
    run();
  };

  const actions: PeekAction[] = [
    { key: 'edit', glyph: '✎', label: t('edit'), onPress: then(() => onEdit(habit)) },
    {
      key: 'active',
      glyph: habit.active ? '⏸' : '▶',
      label: habit.active ? inactivateLabel : activateLabel,
      onPress: then(() => onToggleActive(habit)),
    },
    { key: 'delete', glyph: '✕', label: t('delete'), onPress: then(() => onDelete(habit.id)) },
  ];

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className={cn(
          'flex w-full items-start gap-3 rounded-[var(--r-xl)] border px-3.5 py-3 text-left transition-transform active:scale-[0.99]',
          !habit.active && 'opacity-40 grayscale-[0.6]',
        )}
        style={{
          backgroundColor: `color-mix(in oklab, ${accent} 12%, transparent)`,
          borderColor: `color-mix(in oklab, ${accent} 28%, transparent)`,
        }}
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center text-[26px] leading-none">
          <Icon icon={habit.icon} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="truncate text-[12px] text-[var(--text-md)]">
            {tagLabel} · {scheduleText}
          </span>
          <span className="truncate text-[17px] font-bold leading-tight text-[var(--text-hi)] [font-family:var(--f-title)]">
            {habit.name}
          </span>
        </span>
        {isToday && (
          <span
            className={cn(
              'mt-1 h-2 w-2 shrink-0 rounded-full',
              todayDone ? 'bg-[var(--mint)] shadow-[0_0_4px_var(--mint)]' : 'bg-[var(--text-lo)]',
            )}
            title={todayDone ? t('doneToday') : t('pendingToday')}
          />
        )}
      </button>

      <PeekSheet
        open={open}
        onClose={() => setOpen(false)}
        accent={accent}
        icon={<Icon icon={habit.icon} />}
        eyebrow={scheduleText}
        title={habit.name}
        tags={
          <>
            <PeekChip color={accent}>{t('habit')}</PeekChip>
            <PeekChip>{habit.active ? t('active') : t('inactive')}</PeekChip>
          </>
        }
        note={habit.note}
        facts={[
          { glyph: '▦', label: t('schedule'), value: scheduleText },
          { glyph: '⏱', label: t('estimate'), value: habit.duration ? `${habit.duration}m` : '—' },
          { glyph: '✦', label: t('category'), value: tagLabel },
          { glyph: '◉', label: t('status'), value: habit.active ? t('active') : t('inactive') },
        ]}
        actions={actions}
      />
    </>
  );
}
