'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';

import { Icon } from '@/components/common/Icon';
import { AddHabitModal } from '@/features/dashboard/components/habits/AddHabitModal';
import { useHabits } from '@/features/dashboard/hooks/useHabits';
import { useTasks } from '@/features/dashboard/hooks/useTasks';
import { weekDaysOf } from '@/features/dashboard/components/schedule/week-strip';
import { useScheduleBlocks } from '@/features/schedule/hooks/useScheduleBlocks';
import { cn } from '@/libs/utils';
import type { Habit } from '@/types/habit';

import { useRescheduleHabitOccurrence } from '../hooks/useRescheduleHabitOccurrence';
import { collectMovedHabits, habitGrid, habitsOutsideWeek } from '../utils/week-plan';
import { rowBtn, StepShell } from './StepShell';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Modal, ModalBody, ModalFoot, ModalHead } from '@/components/ui/Modal';
import { TimePicker } from '@/components/ui/TimePicker';

const WEEKDAY_FORMAT: Intl.DateTimeFormatOptions = { weekday: 'short' };

function shortDay(date: string): string {
  const [y = 1970, m = 1, d = 1] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', WEEKDAY_FORMAT);
}

export function HabitsStep({ weekStart }: { weekStart: string }) {
  const t = useTranslations('planWeek');
  const days = weekDaysOf(weekStart);
  const from = days[0] ?? weekStart;
  const to = days[6] ?? weekStart;

  const { data: habits = [], isLoading } = useHabits();
  const { data: tasks = [] } = useTasks(from, to);
  const { data: blocks = [] } = useScheduleBlocks({ from, to, sourceType: 'task' });
  const { reschedule, pending, failed } = useRescheduleHabitOccurrence();
  const [editing, setEditing] = useState<{
    habit: Habit;
    date: string;
    time: string;
    sessions: number;
  } | null>(null);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);

  // A habit moved for one day shows its new time(s) there: the move takes the whole day over.
  const moved = useMemo(() => collectMovedHabits(tasks, blocks), [tasks, blocks]);

  const rows = habitGrid(habits, weekStart);
  // Habits not in the grid (inactive, or nothing this week), so one can still be found and edited.
  const others = habitsOutsideWeek(habits, weekStart);

  /** The times of one habit on one day, each a button that opens the move dialog. */
  function renderTimes(habit: Habit, cell: { date: string; times: string[] }, compact: boolean) {
    const movedTime = moved.get(`${habit.id}|${cell.date}`);
    const times = movedTime ?? cell.times;
    if (times.length === 0) return <span className="text-[var(--text-lo)]">–</span>;
    return (
      <div className="flex flex-col gap-1">
        {times.map((time) => (
          <button
            key={time}
            type="button"
            disabled={movedTime !== undefined}
            title={movedTime ? t('habits.movedHint') : t('habits.moveHint')}
            aria-label={`${movedTime ? t('habits.movedHint') : t('habits.moveHint')}: ${habit.name} ${cell.date} ${time}`}
            onClick={() =>
              setEditing({ habit, date: cell.date, time, sessions: cell.times.length })
            }
            className={cn(
              rowBtn,
              compact && 'px-0.5 py-1.5 text-[10px]',
              movedTime && 'border-[var(--gold)] text-[var(--gold)]',
            )}
          >
            {time}
          </button>
        ))}
      </div>
    );
  }

  return (
    <StepShell title={t('habits.title')} hint={t('habits.hint')}>
      {others.length > 0 && (
        <Select
          value=""
          searchable
          placeholder={t('habits.findOther')}
          containerClassName="w-full sm:w-[240px]"
          triggerClassName="h-[34px] px-3 py-1.5 text-[12px]"
          options={others.map((h) => ({
            value: h.id,
            label: (
              <span className="flex min-w-0 items-center gap-2">
                <Icon icon={h.icon} className="shrink-0 text-[16px]" />
                <span className="truncate">{h.name}</span>
                {!h.active && (
                  <span className="shrink-0 text-[10px] uppercase text-[var(--text-lo)]">
                    ⏸ {t('habits.inactive')}
                  </span>
                )}
              </span>
            ),
            searchText: h.name,
          }))}
          onValueChange={(id) => {
            const found = others.find((h) => h.id === id);
            if (found) setEditingHabit(found);
          }}
        />
      )}

      {isLoading ? (
        <p className="text-[12px] text-[var(--text-lo)]">…</p>
      ) : rows.length === 0 ? (
        <p className="text-[12px] text-[var(--text-lo)]">{t('habits.empty')}</p>
      ) : (
        <>
          {/* Phones: one card per habit, the seven days side by side, so nothing needs a sideways scroll. */}
          <div className="overflow-hidden rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--panel)] sm:hidden">
            {rows.map(({ habit, cells }) => (
              <div key={habit.id} className="border-t border-[var(--border)] p-3 first:border-t-0">
                <div className="mb-2 flex items-center gap-1.5 text-[13px] text-[var(--text-hi)]">
                  <Icon icon={habit.icon} className="text-[16px]" />
                  <span className="truncate">{habit.name}</span>
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {cells.map((cell) => (
                    <div
                      key={cell.date}
                      className="flex min-w-0 flex-col items-stretch gap-1 text-center"
                    >
                      <div className="text-[10px] leading-tight text-[var(--text-lo)]">
                        {shortDay(cell.date).slice(0, 2)}
                        <br />
                        {cell.date.slice(8)}
                      </div>
                      {renderTimes(habit, cell, true)}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Wider screens: one table, a row per habit. */}
          <div className="hidden overflow-x-auto rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--panel)] sm:block">
            <table className="w-full border-collapse text-[12px]">
              <thead>
                <tr className="text-left text-[var(--text-lo)]">
                  <th className="p-2 font-normal">{t('habits.habit')}</th>
                  {days.map((d) => (
                    <th key={d} className="p-2 font-normal">
                      {shortDay(d)} {d.slice(8)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(({ habit, cells }) => (
                  <tr key={habit.id} className="border-t border-[var(--border)]">
                    <td className="p-2 text-[var(--text-hi)]">
                      <span className="flex items-center gap-1.5">
                        <Icon icon={habit.icon} className="text-[14px]" />
                        <span className="truncate">{habit.name}</span>
                      </span>
                    </td>
                    {cells.map((cell) => (
                      <td key={cell.date} className="p-2 align-top">
                        {renderTimes(habit, cell, false)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} maxWidth="420px" bottomSheet>
        {editing && (
          <>
            <ModalHead
              title={t('habits.moveTitle', { name: editing.habit.name, date: editing.date })}
            />
            <ModalBody className="flex flex-col gap-3">
              <TimePicker
                value={editing.time}
                onChange={(time) => setEditing({ ...editing, time })}
                aria-label={t('habits.time')}
              />
              {editing.sessions > 1 && (
                <p className="text-[11px] text-[var(--gold)]">{t('habits.multiWarn')}</p>
              )}
              {failed && (
                <p role="alert" className="text-[11px] text-[var(--rose)]">
                  {t('habits.failed')}
                </p>
              )}
            </ModalBody>
            <ModalFoot>
              <Button
                variant="ghost"
                className="mr-auto"
                onClick={() => {
                  setEditingHabit(editing.habit);
                  setEditing(null);
                }}
              >
                {t('habits.editHabit')}
              </Button>
              <Button variant="ghost" onClick={() => setEditing(null)}>
                {t('habits.cancel')}
              </Button>
              <Button
                variant="primary"
                disabled={pending || !editing.time}
                onClick={() =>
                  reschedule(editing.habit, editing.date, editing.time, () => setEditing(null))
                }
              >
                {pending ? '…' : t('habits.save')}
              </Button>
            </ModalFoot>
          </>
        )}
      </Modal>

      {editingHabit && (
        <AddHabitModal
          editing={editingHabit}
          onClose={() => setEditingHabit(null)}
          onSaved={() => setEditingHabit(null)}
        />
      )}
    </StepShell>
  );
}
