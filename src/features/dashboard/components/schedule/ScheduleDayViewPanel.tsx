'use client';

import { useEffect, useMemo, useState } from 'react';

import { createPortal } from 'react-dom';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/Button';
import { cn } from '@/libs/utils';
import { Modal, ModalBody, ModalFoot, ModalHead } from '@/components/ui/Modal';
import { TaskDayView } from '@/features/tasks/components/day/TaskDayView';
import { OccurrenceModal } from '@/features/events/components/OccurrenceModal';
import { useEventOccurrences, useOverrideEvent } from '@/features/events/hooks/useEvents';
import { eventToUITask } from '@/features/tasks/data/adapters';
import type { EventOccurrence } from '@/types';
import { AddTaskModal } from '@/features/tasks/components/shared/AddTaskModal';
import { EditTaskModal } from '@/features/tasks/components/shared/EditTaskModal';
import { parseLocalDate, toLocalDate } from '@/features/tasks/utils/date.utils';

import type { UITask } from '@/features/tasks/data/mock';

import { useCollapseOnScroll } from '../../hooks/useCollapseOnScroll';
import { useDeleteQuest } from '../../hooks/useDeleteQuest';
import { useScheduleDayTasks } from '../../hooks/useScheduleDayTasks';
import type { Quest } from '../../types';
import { AddHabitModal } from '../habits/AddHabitModal';
import { AddQuestModal } from './AddQuestModal';
import { NewItemMenu } from './NewItemMenu';
import { formatHours, type DayLoad } from './week-strip';

interface Props {
  date: string;
  onDateChange: (d: string) => void;
  showTasks?: boolean;
  showQuests?: boolean;
  showHabits?: boolean;
  onAddQuest?: (q: Quest) => void;
  /**
   * Below `md` the "+ New" button lives in the schedule's control row, not in this panel's quest
   * header. When set, the menu is rendered there; its state and modals stay here.
   */
  newMenuTarget?: HTMLElement | null;
  /** Phone only: the day's time on the clock against the daily capacity, shown under the progress. */
  load?: DayLoad;
  /** Phone only: list the day's events in their slots, like the app. */
  showEvents?: boolean;
  /** Phone only: told when the list is read down far enough that its headers fold away. */
  onFoldChange?: (folded: boolean) => void;
}

export function ScheduleDayViewPanel({
  date,
  onDateChange,
  showTasks = true,
  showQuests = true,
  showHabits = true,
  onAddQuest,
  newMenuTarget = null,
  load,
  showEvents = false,
  onFoldChange,
}: Props) {
  const t = useTranslations('dashboard');

  const {
    tasks,
    visibleTasks,
    selectedDate,
    isFetchingDayTasks,
    isRescheduling,
    progress,
    editingTask,
    isSavingEdit,
    onToggleDone,
    onCompleteTask,
    onMoveToSlot,
    onRescheduleHabit,
    onEdit,
    onSaveEdit,
    onCloseEdit,
  } = useScheduleDayTasks({
    date,
    showTasks,
    showQuests,
    showHabits,
    requireBlock: true,
  });

  // ── Create-modal + expand UI state ─────────────────────────────────────────
  const [showAddQuestModal, setShowAddQuestModal] = useState(false);
  const [deletingQuest, setDeletingQuest] = useState<UITask | null>(null);
  const tCommon = useTranslations('common');
  const { mutate: deleteQuest, isPending: deletingQuestPending } = useDeleteQuest();
  const [showAddTaskModal, setShowAddTaskModal] = useState(false);
  const [showAddHabitModal, setShowAddHabitModal] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // ── Events (phone) ─────────────────────────────────────────────────────────
  // They share the slots with tasks, but are not tickable and never count in the day's progress.
  const { data: dayEvents = [] } = useEventOccurrences(date, date, showEvents);
  const { mutate: overrideEvent } = useOverrideEvent();
  const [editingEvent, setEditingEvent] = useState<EventOccurrence | null>(null);
  const listTasks = useMemo(
    () => (showEvents ? [...visibleTasks, ...dayEvents.map(eventToUITask)] : visibleTasks),
    [showEvents, visibleTasks, dayEvents],
  );
  const { collapsed: progressHidden, onScroll: onListScroll } = useCollapseOnScroll(
    `${date}:${listTasks.length}`,
  );
  useEffect(() => {
    onFoldChange?.(progressHidden);
    return () => onFoldChange?.(false);
  }, [progressHidden, onFoldChange]);
  const editFromList = (task: UITask) => {
    if (task.source !== 'event') return onEdit(task);
    setEditingEvent(dayEvents.find((e) => e.id === task.id) ?? null);
  };

  const newMenu = (
    <NewItemMenu
      showQuestOption={!!onAddQuest}
      onSelectTask={() => setShowAddTaskModal(true)}
      onSelectQuest={() => setShowAddQuestModal(true)}
      onSelectHabit={() => setShowAddHabitModal(true)}
    />
  );

  return (
    <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
      {newMenuTarget && createPortal(newMenu, newMenuTarget)}
      {/* Quest header + progress */}
      {showQuests && (
        <div className={questHeaderWrap}>
          {/* With the menu moved up there is only a title left, and the schedule's own title is
              already on screen — so the row goes below `md` and the progress bar leads. */}
          <div className={cn(questTitleRow, newMenuTarget && 'max-md:hidden')}>
            <span className={questSparkle}>✦</span>
            <span className={questTitleText}>{t('quests.title')}</span>
            {!newMenuTarget && newMenu}
          </div>
          {/* Phone: progress in two rows (counts, then two thin bars) so the list keeps the room.
              It folds away while the list is read downward and returns on the way up. */}
          <div
            aria-hidden={progressHidden}
            inert={progressHidden}
            className={cn(
              progMobileWrap,
              progressHidden ? 'grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr]',
            )}
          >
            <div className="min-h-0 overflow-hidden">
              <div className={progMobile}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <div className="flex items-baseline gap-1.5">
                    <span className={progMobileCount}>{progress.done}</span>
                    <span className={progMobileOf}>
                      {t('quests.cleared', { total: progress.total })}
                    </span>
                  </div>
                  {load && (
                    <div className="flex items-baseline gap-1.5 text-[12px] text-[var(--text-mid)]">
                      <span>{t('quests.workload')}</span>
                      <span className={cn('font-semibold', loadText[load.status])}>
                        {formatHours(load.planned)} / {formatHours(load.capacity)}
                        {load.eventMinutes > 0 && (
                          <span className="ml-1 text-[var(--rose)]">
                            ({t('quests.workloadEvents', { time: formatHours(load.eventMinutes) })})
                          </span>
                        )}
                      </span>
                    </div>
                  )}
                </div>
                <div className="flex flex-col gap-1">
                  <div className={progMobileTrack}>
                    <div className={progMobileFill} style={{ width: `${progress.pct}%` }} />
                  </div>
                  {load && (
                    <div className="h-[3px] overflow-hidden rounded-full bg-[var(--border)]">
                      <div
                        className={cn('h-full rounded-full', loadFill[load.status])}
                        style={{
                          width: `${Math.min(100, load.capacity > 0 ? (load.planned / load.capacity) * 100 : 0)}%`,
                        }}
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
          <div className={cn(questProgressRow, 'max-md:hidden')}>
            <div className={progBarWrap}>
              <div className={progLabel}>
                <span>{t('quests.dailyProgress')}</span>
                <span className={progLabelValue}>
                  {t('quests.completed', { done: progress.done, total: progress.total })}
                </span>
              </div>
              <div className={progTrack}>
                <div className={progFill} style={{ width: `${progress.pct}%` }} />
              </div>
            </div>
            <div className={progPctWrap}>
              <div className={progPct}>{progress.pct}%</div>
              <div className={progDone}>{t('quests.done')}</div>
            </div>
          </div>
        </div>
      )}

      {/* TaskDayView */}
      <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
        <TaskDayView
          tasks={listTasks}
          allTasks={tasks}
          selectedDate={selectedDate}
          setSelectedDate={(d) => onDateChange(toLocalDate(d))}
          isLoadingDay={isFetchingDayTasks}
          expandedId={expandedId}
          setExpandedId={setExpandedId}
          onToggleDone={onToggleDone}
          onMoveToSlot={onMoveToSlot}
          onRescheduleHabit={onRescheduleHabit}
          onCompleteTask={onCompleteTask}
          onEdit={editFromList}
          onDeleteQuest={setDeletingQuest}
          rescheduleLoading={isRescheduling}
          splitMode="week"
          hideSidePanel
          hideDateNavOnMobile
          roundedTop={!showQuests}
          hideProgress={showQuests}
          onListScroll={onListScroll}
        />
      </div>

      {/* Move or skip one occurrence of a repeating event without touching the series */}
      <OccurrenceModal
        occurrence={editingEvent}
        onClose={() => setEditingEvent(null)}
        onMove={(occ, change) => {
          overrideEvent({ id: occ.eventId, date: occ.date, ...change });
          setEditingEvent(null);
        }}
        onSkip={(occ) => {
          overrideEvent({ id: occ.eventId, date: occ.date, cancelled: true });
          setEditingEvent(null);
        }}
      />

      {/* Modals */}
      {showAddQuestModal && onAddQuest && (
        <AddQuestModal
          onAdd={(q) => {
            onAddQuest(q);
            setShowAddQuestModal(false);
          }}
          onClose={() => setShowAddQuestModal(false)}
        />
      )}
      <AddTaskModal
        open={showAddTaskModal}
        onClose={() => setShowAddTaskModal(false)}
        onSaved={() => setShowAddTaskModal(false)}
        defaultValues={{ startDate: parseLocalDate(date) }}
      />
      {showAddHabitModal && (
        <AddHabitModal
          onClose={() => setShowAddHabitModal(false)}
          onSaved={() => setShowAddHabitModal(false)}
        />
      )}
      {/* Quests have no edit path, so removing a mistaken one is the only repair */}
      <Modal open={deletingQuest !== null} onClose={() => setDeletingQuest(null)} maxWidth="360px">
        <ModalHead
          title={
            <>
              <span className="text-[var(--rose)]">⚠</span> {t('quests.deleteTitle')}
            </>
          }
        />
        <ModalBody>
          <p className="text-[12px] leading-relaxed text-[var(--text-mid)]">
            {t.rich('quests.deleteConfirm', {
              title: deletingQuest?.title ?? '',
              strong: (chunks) => <strong className="text-[var(--text-hi)]">{chunks}</strong>,
            })}
          </p>
        </ModalBody>
        <ModalFoot>
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-end">
            <Button
              variant="ghost"
              onClick={() => setDeletingQuest(null)}
              disabled={deletingQuestPending}
              className="w-full justify-center sm:w-auto"
            >
              {tCommon('cancel')}
            </Button>
            <Button
              variant="danger"
              disabled={deletingQuestPending}
              onClick={() => {
                if (deletingQuest?.sourceId) deleteQuest(deletingQuest.sourceId);
                setDeletingQuest(null);
              }}
              className="w-full justify-center sm:w-auto"
            >
              {deletingQuestPending ? '…' : t('quests.deleteAction')}
            </Button>
          </div>
        </ModalFoot>
      </Modal>

      <EditTaskModal
        task={editingTask}
        open={editingTask !== null}
        onClose={onCloseEdit}
        onSave={onSaveEdit}
        saving={isSavingEdit}
      />
    </div>
  );
}

// ── Quest header styles ────────────────────────────────────────────────────────

const questHeaderWrap =
  'shrink-0 border-b max-md:border-b-0 border-[var(--border)] bg-[oklch(0.74_0.17_85_/_0.03)]';
const questTitleRow =
  'flex items-center gap-2 px-2.5 pt-1.5 pb-1 sm:px-[14px] sm:pt-[8px] sm:pb-[6px]';
const questSparkle = 'text-[14px] animate-[spin_4s_linear_infinite]';
const questTitleText =
  'flex-1 [font-family:var(--f-title)] text-[13px] font-bold tracking-[0.08em] text-[var(--text-hi)]';
const questProgressRow = 'flex items-center gap-2.5 px-2.5 pb-1.5 sm:px-[14px] sm:pb-[8px]';
const progBarWrap = 'flex-1 flex flex-col gap-[3px]';
const progLabel = 'flex justify-between text-[9px] text-[var(--text-mid)] tracking-[0.06em]';
const progLabelValue = 'text-[var(--mint)] font-bold';
const progTrack =
  'h-[6px] bg-[var(--panel3)] rounded-[4px] overflow-hidden border border-[var(--border)]';
const progFill =
  'h-full rounded-[4px] bg-[linear-gradient(90deg,var(--mint),var(--cyan))] shadow-[0_0_8px_oklch(0.76_0.14_162_/_0.5)] transition-[width] duration-[600ms] ease-[ease]';
// The percentage repeats "3/5 Complete" beside it; below `md` the bar and that count are enough.
const progPctWrap = 'text-center min-w-[34px]';
const progPct = 'font-[var(--font-title)] text-[14px] font-bold text-[var(--mint)]';
const progDone = 'text-[8px] text-[var(--text-mid)] tracking-[0.08em]';

const loadText = {
  normal: 'text-[var(--text-hi)]',
  tight: 'text-[var(--gold)]',
  overloaded: 'text-[var(--rose)]',
} as const;
const loadFill = {
  normal: 'bg-[var(--mint)]',
  tight: 'bg-[var(--gold)]',
  overloaded: 'bg-[var(--rose)]',
} as const;
const progMobileWrap =
  'md:hidden grid transition-[grid-template-rows,opacity] duration-200 motion-reduce:transition-none';
const progMobile = 'flex flex-col gap-1.5 px-3 pb-2 pt-1';
const progMobileCount =
  '[font-family:var(--f-title)] text-[20px] font-bold leading-none text-[var(--gold-hi)]';
const progMobileOf = 'text-[12px] text-[var(--text-mid)]';
const progMobileTrack = 'h-1 overflow-hidden rounded-full bg-[var(--border)]';
const progMobileFill =
  'h-full rounded-full bg-gradient-to-r from-[var(--gold-2)] to-[var(--gold-hi)] transition-[width] duration-500';
