'use client';

import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';

import { Icon } from '@/components/common/Icon';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { queryKeys } from '@/constants/query-keys';
import { useCreateNote, useNotes } from '@/features/notes/hooks/useNotes';
import { useCalendar } from '@/features/schedule/hooks/useCalendar';
import { EditTaskModal } from '@/features/tasks/components/shared/EditTaskModal';
import { QuestCard } from '@/features/tasks/components/shared/QuestCard';
import { parseLocalDate, todayISO, toLocalDate } from '@/features/tasks/utils/date.utils';
import { cn } from '@/libs/utils';
import type { CalendarItem, Category } from '@/types';
import type { UITask } from '@/features/tasks/data/mock';

import { useCategories } from '../../hooks/useCategories';
import { useCreateTask } from '../../hooks/useCreateTask';
import { useScheduleDayTasks } from '../../hooks/useScheduleDayTasks';
import type { ScheduleDisplayOptions } from '../../hooks/useScheduleState';
import { monthGrid, shiftMonth } from './planner-grid';

interface Props {
  date: string;
  display: ScheduleDisplayOptions;
  onDateChange: (date: string) => void;
}

type Range = 'month' | 'week';

const MAX_DOTS = 3;

export function PlannerView({ date, display, onDateChange }: Props) {
  const t = useTranslations('dashboard.planner');
  const locale = useLocale();
  const [range, setRange] = useState<Range>('month');
  const today = todayISO();
  const selected = parseLocalDate(date);

  const grid = useMemo(() => monthGrid(date), [date]);
  const weeks = range === 'month' ? grid : grid.filter((week) => week.includes(date)).slice(0, 1);
  const { data: items = [] } = useCalendar(weeks[0]?.[0] ?? date, weeks.at(-1)?.[6] ?? date);

  const byDay = useMemo(() => {
    const map = new Map<string, CalendarItem[]>();
    for (const item of items) {
      const visible =
        item.sourceType === 'task'
          ? display.showTasks
          : item.sourceType === 'habit'
            ? display.showHabits
            : item.sourceType === 'quest'
              ? display.showQuests
              : display.showEvents;
      if (!visible) continue;
      const list = map.get(item.date);
      if (list) list.push(item);
      else map.set(item.date, [item]);
    }
    return map;
  }, [items, display]);

  function shift(delta: number) {
    if (range === 'month') return onDateChange(shiftMonth(date, delta));
    const next = parseLocalDate(date);
    next.setDate(next.getDate() + delta * 7);
    onDateChange(toLocalDate(next));
  }

  const format = (d: Date, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, options).format(d);
  const dayShort = format(selected, { day: 'numeric', month: 'numeric' });

  return (
    <div className={outer}>
      <div className={card}>
        <div className="flex items-center justify-between gap-2">
          <h2 className={title}>{t('title')}</h2>
          <div className={rangeGroup}>
            {(['month', 'week'] as const).map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={range === r}
                className={cn(rangeBtn, range === r && rangeBtnActive)}
                onClick={() => setRange(r)}
              >
                {t(r)}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between">
          <button type="button" className={arrow} onClick={() => shift(-1)} aria-label={t('prev')}>
            <Icon icon="ArrowLeft" />
          </button>
          <span className="text-[13px] font-bold capitalize text-[var(--text-hi)]">
            {format(selected, { month: 'long', year: 'numeric' })}
          </span>
          <button type="button" className={arrow} onClick={() => shift(1)} aria-label={t('next')}>
            <Icon icon="ArrowRight" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1">
          {grid[0]?.map((d) => (
            <div key={d} className={weekday}>
              {format(parseLocalDate(d), { weekday: 'short' })}
            </div>
          ))}
          {weeks.flat().map((d) => {
            const dayItems = byDay.get(d) ?? [];
            const work = dayItems.filter((i) => i.sourceType !== 'event');
            const isSelected = d === date;
            return (
              <button
                key={d}
                type="button"
                aria-pressed={isSelected}
                aria-current={d === today ? 'date' : undefined}
                onClick={() => onDateChange(d)}
                className={cn(
                  cell,
                  d.slice(0, 7) !== date.slice(0, 7) && 'opacity-35',
                  d === today && cellToday,
                  isSelected && cellSelected,
                )}
              >
                {dayItems.length > work.length && <span className={flag}>⚑</span>}
                <span className="text-[13px] font-bold leading-none [font-family:var(--f-title)]">
                  {parseLocalDate(d).getDate()}
                </span>
                <span className="flex h-[7px] items-center gap-[2px]">
                  {work.slice(0, MAX_DOTS).map((item) => (
                    <span
                      key={item.id}
                      // The same dots as the week strip: done is filled, the rest dim.
                      className={cn(
                        'h-[5px] w-[5px] rounded-full',
                        item.status === 'done'
                          ? isSelected
                            ? 'bg-[var(--on-gold-fill)]'
                            : 'bg-[var(--mint)]'
                          : isSelected
                            ? 'bg-[var(--on-gold-fill)] opacity-30'
                            : 'bg-[var(--border-hi)]',
                      )}
                    />
                  ))}
                  {work.length > MAX_DOTS && (
                    <span className="text-[8px] font-bold leading-none">
                      +{work.length - MAX_DOTS}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
        <DayList
          date={date}
          display={display}
          heading={format(selected, { weekday: 'long', day: 'numeric', month: 'numeric' })}
          dayShort={dayShort}
        />
        {/* Keyed by day so a half-typed note never lands on another one. */}
        <DayNote key={`note-${date}`} date={date} dayShort={dayShort} />
      </div>
    </div>
  );
}

function DayList({
  date,
  display,
  heading,
  dayShort,
}: {
  date: string;
  display: ScheduleDisplayOptions;
  heading: string;
  dayShort: string;
}) {
  const t = useTranslations('dashboard.planner');
  const router = useRouter();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(true);
  const [name, setName] = useState('');
  const { data: categories = [] } = useCategories();
  const createTask = useCreateTask();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const {
    visibleTasks,
    isDayReady,
    editingTask,
    isSavingEdit,
    onToggleDone,
    onCompleteTask,
    onEdit,
    onSaveEdit,
    onCloseEdit,
  } = useScheduleDayTasks({
    date,
    showTasks: display.showTasks,
    showQuests: display.showQuests,
    showHabits: display.showHabits,
    onEditHabit: () => router.push('/dashboard?tab=habits'),
  });

  // What is on screen only changes once the next day has fully arrived: emptying the list in
  // between made the page shrink and jump.
  const [shown, setShown] = useState<{ date: string; heading: string; tasks: UITask[] } | null>(
    null,
  );
  if (isDayReady && (shown?.tasks !== visibleTasks || shown.date !== date)) {
    setShown({ date, heading, tasks: visibleTasks });
  }
  const stale = shown?.date !== date;

  // A half-typed line or an open card belongs to the day it was started on.
  const [draftDate, setDraftDate] = useState(date);
  if (draftDate !== date) {
    setDraftDate(date);
    setName('');
    setExpandedId(null);
  }

  // The ledger spans the loaded week; keep the shown day's rows only.
  const offset = shown
    ? Math.round(
        (parseLocalDate(shown.date).getTime() - parseLocalDate(todayISO()).getTime()) / 86_400_000,
      )
    : 0;
  const rows = (shown?.tasks ?? [])
    .filter((task) => task.day === offset && !task.cancelled)
    .sort((a, b) => (a.startTime ?? '99').localeCompare(b.startTime ?? '99'));
  const done = rows.filter((task) => task.done).length;

  // Same default category as the task form.
  const category =
    (categories as Category[]).find((c) => c.name.toLowerCase() === 'task') ??
    (categories as Category[])[0];

  function add(e: React.FormEvent) {
    e.preventDefault();
    const value = name.trim();
    if (!value || !category || createTask.isPending) return;
    createTask.mutate(
      { name: value, tagId: category.id, color: 'gold', icon: '📄', startDate: date },
      {
        onSuccess: () => {
          setName('');
          void queryClient.invalidateQueries({ queryKey: queryKeys.calendar.all });
        },
      },
    );
  }

  return (
    <section className={section}>
      <button
        type="button"
        className={sectionHead}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="capitalize">
          {shown?.heading ?? heading}{' '}
          <span className="font-normal text-[var(--text-lo)]">
            ({done}/{rows.length})
          </span>
        </span>
        <Icon icon="ArrowRight" className={cn(chevron, open && 'rotate-90')} />
      </button>

      {open && (
        <ul
          // Rows from the previous day are only there to hold the space — not to be tapped.
          aria-busy={stale}
          inert={stale}
          className={cn(
            'flex flex-col gap-2 pt-1 transition-opacity duration-200',
            stale && 'opacity-50',
          )}
        >
          {shown && rows.length === 0 && <li className={empty}>{t('empty')}</li>}
          {rows.map((task) => (
            <li key={task.id}>
              <QuestCard
                task={task}
                expanded={expandedId === task.id}
                onExpand={() => setExpandedId(expandedId === task.id ? null : task.id)}
                onToggleDone={onToggleDone}
                onCompleteTask={onCompleteTask}
                onEdit={onEdit}
              />
            </li>
          ))}
        </ul>
      )}

      <AddLine
        value={name}
        onChange={setName}
        onSubmit={add}
        maxLength={100}
        placeholder={t('addFor', { date: dayShort })}
        disabled={!category || createTask.isPending}
        submitLabel={t('add')}
      />

      <EditTaskModal
        task={editingTask}
        open={editingTask !== null}
        onClose={onCloseEdit}
        onSave={onSaveEdit}
        saving={isSavingEdit}
      />
    </section>
  );
}

function DayNote({ date, dayShort }: { date: string; dayShort: string }) {
  const t = useTranslations('dashboard.planner');
  const [open, setOpen] = useState(false);
  const [content, setContent] = useState('');
  const { data: notes = [] } = useNotes();
  const createNote = useCreateNote();
  const dayNotes = notes.filter((n) => n.date === date);

  function add(e: React.FormEvent) {
    e.preventDefault();
    const value = content.trim();
    if (!value || createNote.isPending) return;
    createNote.mutate({ content: value, date }, { onSuccess: () => setContent('') });
  }

  return (
    <section className={section}>
      <button
        type="button"
        className={sectionHead}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span>
          ✎ {t('note', { date: dayShort })}{' '}
          <span className="font-normal text-[var(--text-lo)]">
            {dayNotes.length > 0 ? `(${dayNotes.length})` : t('noteHint')}
          </span>
        </span>
        <Icon icon="ArrowRight" className={cn(chevron, open && 'rotate-90')} />
      </button>

      {open && (
        <>
          <ul>
            {dayNotes.map((n) => (
              <li
                key={n.id}
                className={cn(
                  'whitespace-pre-wrap break-words py-1.5 text-[12px] text-[var(--text-mid)]',
                  n.archivedAt && 'line-through opacity-50',
                )}
              >
                {n.content}
              </li>
            ))}
          </ul>
          <AddLine
            value={content}
            onChange={setContent}
            onSubmit={add}
            maxLength={2000}
            placeholder={t('notePlaceholder')}
            disabled={createNote.isPending}
            submitLabel={t('add')}
          />
        </>
      )}
    </section>
  );
}

/** One-line capture: the design system's input and primary button. */
function AddLine({
  value,
  onChange,
  onSubmit,
  maxLength,
  placeholder,
  disabled,
  submitLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  maxLength: number;
  placeholder: string;
  disabled: boolean;
  submitLabel: string;
}) {
  return (
    <form onSubmit={onSubmit} className="mt-2 flex items-center gap-2">
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={maxLength}
        placeholder={placeholder}
        aria-label={placeholder}
        containerClassName="flex-1"
      />
      <Button
        type="submit"
        variant="primary"
        size="icon"
        className="h-[42px] w-[42px] shrink-0"
        disabled={disabled || !value.trim()}
        aria-label={submitLabel}
      >
        ＋
      </Button>
    </form>
  );
}

// The deep foot lets the last input scroll clear of the floating ＋ button.
const outer = 'flex-1 min-h-0 overflow-y-auto p-2 pb-24 sm:p-3 sm:pb-24';
const card =
  'flex w-full flex-col gap-3 rounded-[var(--r-lg)] border border-[var(--border)] bg-[var(--panel)] p-3';
const title = '[font-family:var(--f-title)] text-[15px] font-bold text-[var(--text-hi)]';
const rangeGroup = 'flex gap-1 rounded-[var(--r-md)] bg-[var(--panel2)] p-1';
const rangeBtn =
  'rounded-[var(--r-sm)] px-3 py-1.5 text-[11px] font-bold text-[var(--text-lo)] cursor-pointer';
const rangeBtnActive = 'bg-[var(--gold-fill)] text-[var(--on-gold-fill)]';
const arrow =
  'flex h-8 w-8 items-center justify-center text-[var(--text-mid)] cursor-pointer hover:text-[var(--gold)]';
const weekday = 'py-1 text-center text-[10px] font-bold uppercase text-[var(--text-lo)]';
const cell =
  'relative flex h-12 flex-col items-center justify-center gap-1 rounded-[var(--r-md)] border border-transparent text-[var(--text-mid)] cursor-pointer hover:bg-[var(--panel2)]';
const cellToday = 'bg-[var(--panel2)] border-[var(--gold-fill)]';
// The same fill as the picked day chip in the week strip, so a chosen day looks alike everywhere.
const cellSelected =
  'border-[var(--gold-fill)] bg-gradient-to-br from-[var(--gold-fill-2)] to-[var(--gold-fill)] text-[var(--on-gold-fill)] hover:from-[var(--gold-fill-2)] hover:to-[var(--gold-fill)] btn-shadow-primary';
const flag = 'absolute right-1 top-0.5 text-[9px] leading-none';
const section = 'border-t border-dashed border-[var(--border)] pt-2';
const sectionHead =
  'flex w-full items-center justify-between py-1 text-left text-[12px] font-bold text-[var(--text-hi)] cursor-pointer outline-none focus-visible:text-[var(--gold)]';
const chevron = 'shrink-0 text-[16px] text-[var(--gold)] transition-transform';
const empty = 'py-3 text-center text-[12px] text-[var(--text-lo)]';
