'use client';

import { useState } from 'react';
import { useDraggable, useDroppable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { useTranslations } from 'next-intl';

import { cn } from '@/libs/utils';

import { type SlotMeta, type UITask } from '../../data/mock';
import { QuestCard } from '../shared/QuestCard';

const PAGE_SIZE = 10;

// ─── Droppable slot column ────────────────────────────────────────────────────

interface SlotColumnProps {
  slot: SlotMeta;
  tasks: UITask[];
  expandedId: string | null;
  setExpandedId: (id: string | null) => void;
  onToggleDone: (id: string) => void;
  onReschedule?: (task: UITask) => void;
  onCompleteTask?: (id: string) => void;
  onEdit?: (task: UITask) => void;
  onDeleteQuest?: (task: UITask) => void;
  onClone?: (task: UITask) => void;
  onMoveToNextDay?: (task: UITask) => void;
  draggingId: string | null;
  /** Below `md`, drop the colour bar and the rules: sections run together as plain headed lists. */
  flatOnMobile?: boolean;
}

export function SlotColumn({
  slot,
  tasks,
  expandedId,
  setExpandedId,
  onToggleDone,
  onReschedule,
  onCompleteTask,
  onEdit,
  onDeleteQuest,
  onClone,
  onMoveToNextDay,
  draggingId,
  flatOnMobile = false,
}: SlotColumnProps) {
  const t = useTranslations('tasks');
  const { setNodeRef, isOver } = useDroppable({ id: slot.id });
  const [showAll, setShowAll] = useState(false);

  /**
   * Null until the reader opens or closes this slot themselves; after that
   * their choice wins. Left alone, an empty slot folds away — four of them
   * standing open with nothing inside was most of the day's scroll.
   *
   * A drag forces every slot open regardless, because a folded one offers
   * nowhere to drop.
   */
  const [chosenCollapsed, setChosenCollapsed] = useState<boolean | null>(null);
  const collapsed = draggingId ? false : (chosenCollapsed ?? tasks.length === 0);

  const sortedTasks = [...tasks].sort((a, b) => {
    if (!a.startTime && !b.startTime) return 0;
    if (!a.startTime) return 1;
    if (!b.startTime) return -1;
    return a.startTime.localeCompare(b.startTime);
  });

  const visibleTasks = showAll ? sortedTasks : sortedTasks.slice(0, PAGE_SIZE);
  const hiddenCount = sortedTasks.length - visibleTasks.length;

  return (
    <div
      ref={setNodeRef}
      className={cn(slotBase, isOver && slotOver, flatOnMobile && 'max-md:border-l-0')}
      style={{
        borderLeftColor: slot.color,
        backgroundColor: isOver ? slot.bg : undefined,
      }}
    >
      <SlotHeader
        slot={slot}
        count={tasks.length}
        collapsed={collapsed}
        onToggle={() => setChosenCollapsed(!collapsed)}
        flat={flatOnMobile}
      />

      {collapsed ? null : tasks.length === 0 ? (
        <EmptySlot color={slot.color} />
      ) : (
        <>
          {visibleTasks.map((t) => (
            <DraggableCard
              key={t.id}
              task={t}
              expanded={expandedId === t.id}
              onExpand={() => setExpandedId(expandedId === t.id ? null : t.id)}
              onToggleDone={onToggleDone}
              onReschedule={onReschedule}
              onCompleteTask={onCompleteTask}
              onEdit={onEdit}
              onDeleteQuest={onDeleteQuest}
              onClone={onClone}
              onMoveToNextDay={onMoveToNextDay}
              isDragging={draggingId === t.id}
            />
          ))}

          {/* Show-more / collapse controls */}
          {hiddenCount > 0 && (
            <button
              type="button"
              className={showMoreBtn}
              style={{ color: slot.color, borderColor: `${slot.color.replace(')', ' / 0.35)')}` }}
              onClick={() => setShowAll(true)}
            >
              {t('slotColumn.showMore', { count: hiddenCount })}
            </button>
          )}
          {showAll && tasks.length > PAGE_SIZE && (
            <button
              type="button"
              className={showMoreBtn}
              style={{ color: 'var(--text-lo)', borderColor: 'var(--border)' }}
              onClick={() => setShowAll(false)}
            >
              {t('slotColumn.showLess')}
            </button>
          )}
        </>
      )}
    </div>
  );
}

// ─── Slot header ──────────────────────────────────────────────────────────────

interface SlotHeaderProps {
  slot: SlotMeta;
  count: number;
  collapsed: boolean;
  onToggle: () => void;
  flat?: boolean;
}

function SlotHeader({ slot, count, collapsed, onToggle, flat }: SlotHeaderProps) {
  const t = useTranslations('tasks');

  return (
    <button
      type="button"
      className={cn(slotHead, flat && 'max-md:border-b-0 max-md:pb-0')}
      onClick={onToggle}
      aria-expanded={!collapsed}
      title={collapsed ? t('slotColumn.expandSection') : t('slotColumn.collapseSection')}
    >
      {/* Caret */}
      <span
        className={cn(
          'text-[9px] leading-none transition-transform duration-150 shrink-0',
          collapsed && '-rotate-90',
        )}
        style={{ color: slot.color }}
      >
        ▾
      </span>

      {/* Colored glyph */}
      <span className="text-[13px] leading-none" style={{ color: slot.color }}>
        {slot.glyph}
      </span>

      {/* Label + time */}
      <span
        className="text-[10px] font-black font-[var(--font-title)] tracking-[0.1em] uppercase"
        style={{ color: slot.color }}
      >
        {slot.label}
      </span>
      <span className="text-[9px] text-[var(--text-lo)] ml-0.5">{slot.time}</span>

      {/* Task count badge */}
      <span
        className={slotCount}
        style={
          count > 0
            ? {
                color: slot.color,
                borderColor: slot.color.replace(')', ' / 0.4)'),
                background: slot.bg,
              }
            : undefined
        }
      >
        {count}
      </span>
    </button>
  );
}

// ─── Empty slot ───────────────────────────────────────────────────────────────

function EmptySlot({ color }: { color: string }) {
  const t = useTranslations('tasks');

  return (
    <div className="flex items-center gap-2 py-3 px-2 text-[var(--text-lo)]">
      <div
        className="w-5 h-5 rounded-full border border-dashed flex items-center justify-center text-[11px] opacity-40"
        style={{ borderColor: color, color }}
      >
        +
      </div>
      <span className="text-[10px] opacity-50">{t('slotColumn.empty')}</span>
    </div>
  );
}

// ─── Draggable card wrapper ───────────────────────────────────────────────────

interface DraggableCardProps {
  task: UITask;
  expanded: boolean;
  onExpand: () => void;
  onToggleDone: (id: string) => void;
  onReschedule?: (task: UITask) => void;
  onCompleteTask?: (id: string) => void;
  onEdit?: (task: UITask) => void;
  onDeleteQuest?: (task: UITask) => void;
  onClone?: (task: UITask) => void;
  onMoveToNextDay?: (task: UITask) => void;
  isDragging: boolean;
}

function DraggableCard({
  task,
  expanded,
  onExpand,
  onToggleDone,
  onReschedule,
  onCompleteTask,
  onEdit,
  onDeleteQuest,
  onClone,
  onMoveToNextDay,
  isDragging,
}: DraggableCardProps) {
  const { attributes, listeners, setNodeRef, transform } = useDraggable({ id: task.id });

  const style = transform
    ? { transform: CSS.Translate.toString(transform), zIndex: 50 }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      // `touch-manipulation`, not `touch-none`: the drag only arms after a
      // 250ms press, and until then dnd-kit cancels on the first few pixels of
      // movement. `touch-none` bought nothing for that and cost the reader the
      // ability to scroll the day with a finger on a card.
      className={cn('touch-manipulation flex items-start gap-2', isDragging && 'opacity-40')}
      {...attributes}
      {...listeners}
    >
      <div className="flex-1 min-w-0">
        <QuestCard
          task={task}
          expanded={expanded}
          onExpand={onExpand}
          onToggleDone={onToggleDone}
          onReschedule={onReschedule}
          onCompleteTask={onCompleteTask}
          onEdit={onEdit}
          onDeleteQuest={onDeleteQuest}
          onClone={onClone}
          onMoveToNextDay={onMoveToNextDay}
        />
      </div>
    </div>
  );
}

// ─── Style constants ──────────────────────────────────────────────────────────

const slotBase =
  'px-3 py-2.5 max-sm:px-2 transition-colors duration-150 border-l-[3px] border-transparent';
const slotOver = 'ring-1 ring-inset ring-[oklch(0.74_0.17_85_/_0.25)]';

const slotHead =
  'w-full flex items-center gap-2 mb-2.5 pb-2 border-b border-[var(--border)] cursor-pointer select-none text-left transition-opacity hover:opacity-80';

const slotCount =
  'ml-auto text-[8px] font-bold text-[var(--text-lo)] bg-[var(--panel2)] border border-[var(--border)] px-1.5 py-0.5 rounded-full transition-colors';

const showMoreBtn =
  'w-full mt-1.5 py-1 text-[8px] font-bold font-[var(--font-title)] tracking-[0.08em] border border-dashed rounded-[var(--r-sm)] transition-colors hover:opacity-80 cursor-pointer';
