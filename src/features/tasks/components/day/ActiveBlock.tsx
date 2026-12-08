'use client';

import { useEffect, useId, useState } from 'react';
import { useTranslations } from 'next-intl';

import { cn } from '@/libs/utils';

import { SLOTS, type SlotMeta, type UITask } from '../../data/mock';
import {
  LOW_TIME_MINUTES,
  remainingFraction,
  remainingMinutes,
  resolveActive,
  type ActiveItem,
} from './active-block';

const EVENING_SLOT = SLOTS.find((s) => s.id === 'evening') as SlotMeta;

/** The clock moves every 30 s; a sixty-minute window then shifts the ring by under 1% a tick. */
const TICK_MS = 30_000;

interface ActiveBlockProps {
  tasks: UITask[];
  /** Ticks the running item done; it then leaves the block. */
  onToggleDone: (id: string) => void;
}

export function ActiveBlock({ tasks, onToggleDone }: ActiveBlockProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), TICK_MS);
    return () => clearInterval(id);
  }, []);

  const active = resolveActive(tasks, now);

  // When the window ends, look again at once so the next item (or nothing) replaces it.
  const endMs = active?.window.endMs;
  useEffect(() => {
    if (!endMs) return;
    const id = setTimeout(() => setNow(new Date()), Math.max(0, endMs - Date.now()) + 500);
    return () => clearTimeout(id);
  }, [endMs]);

  // Nothing running needs no announcement — the day's list underneath already shows it.
  if (!active) return null;

  return (
    <>
      <style>{`
        @keyframes active-sweep {
          from { left: -70%; }
          to   { left: 130%; }
        }
      `}</style>
      <ActiveState item={active} nowMs={now.getTime()} onToggleDone={onToggleDone} />
    </>
  );
}

// ─── Active state ─────────────────────────────────────────────────────────────

function ActiveState({
  item,
  nowMs,
  onToggleDone,
}: {
  item: ActiveItem;
  nowMs: number;
  onToggleDone: (id: string) => void;
}) {
  const t = useTranslations('tasks');
  // Each block needs its own gradient id: when two are mounted (one hidden), `url(#id)` finds the
  // hidden one first and a gradient inside a `display: none` tree paints nothing.
  const gradId = `ab-grad-${useId().replace(/:/g, '')}`;
  const { task, window: win } = item;
  // The task's own slot colours it, so a timed item outside the named slots (23:30) still fits.
  const slotMeta = SLOTS.find((s) => s.id === task.slot) ?? EVENING_SLOT;

  const fraction = remainingFraction(win, nowMs);
  const minutes = remainingMinutes(win, nowMs);
  const low = minutes <= LOW_TIME_MINUTES;

  const r = 26;
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference * (1 - fraction);

  return (
    <div
      className={activeWrap}
      style={{
        background: 'linear-gradient(135deg, var(--violet-glow), var(--gold-glow))',
        border: '1px solid oklch(0.68 0.22 295 / 0.45)',
        boxShadow: '0 0 26px var(--violet-glow), inset 0 0 18px oklch(0.68 0.22 295 / 0.06)',
      }}
    >
      {/* Animated sweep line */}
      <div
        className="absolute top-0 h-full w-[60%] pointer-events-none"
        style={{
          background: 'linear-gradient(90deg, transparent, oklch(1 0 0 / 0.07), transparent)',
          animation: 'active-sweep 3.5s linear infinite',
        }}
      />

      {/* Text: what is running, its name, how long is left */}
      <div className="relative flex min-w-0 flex-1 flex-col gap-[3px]">
        <div
          className="truncate text-[8px] font-black uppercase tracking-[0.12em] font-[var(--font-title)]"
          style={{ color: slotMeta.color }}
        >
          ▶ {slotMeta.glyph} {slotMeta.label} · {t('activeBlock.active')}
        </div>
        <div className="truncate text-[13px] font-semibold leading-[1.2] text-[var(--text-hi)] sm:text-[14px]">
          {task.title}
        </div>
        <div
          className={cn(
            'text-[10px] font-semibold',
            low ? 'text-[var(--rose)]' : 'text-[var(--text-mid)]',
          )}
        >
          {timeLeftLabel(t, minutes)}
        </div>
      </div>

      {/* Quick tick */}
      <button
        type="button"
        className={tickBtn}
        style={{ borderColor: `color-mix(in oklab, ${slotMeta.color} 60%, transparent)` }}
        aria-label={t('activeBlock.markDone')}
        title={t('activeBlock.markDone')}
        onClick={() => onToggleDone(task.id)}
      >
        ✓
      </button>

      {/* Ring: the share of the window still left */}
      <div className="relative h-[44px] w-[44px] shrink-0 sm:h-[56px] sm:w-[56px]">
        <svg viewBox="0 0 64 64" className="h-full w-full rotate-[-90deg]">
          <circle
            cx="32"
            cy="32"
            r={r}
            stroke="oklch(0.68 0.22 295 / 0.18)"
            strokeWidth="4"
            fill="none"
          />
          <circle
            cx="32"
            cy="32"
            r={r}
            stroke={low ? 'var(--rose)' : `url(#${gradId})`}
            strokeWidth="4"
            fill="none"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
          />
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={slotMeta.color} />
              <stop offset="100%" stopColor="oklch(0.78 0.16 82)" />
            </linearGradient>
          </defs>
        </svg>
        <div
          className={cn(
            'absolute inset-0 flex items-center justify-center text-[9px] font-bold sm:text-[10px]',
            low ? 'text-[var(--rose)]' : 'text-[var(--text-hi)]',
          )}
        >
          {Math.round(fraction * 100)}%
        </div>
      </div>
    </div>
  );
}

function timeLeftLabel(t: ReturnType<typeof useTranslations>, minutes: number): string {
  if (minutes <= 0) return t('activeBlock.endingSoon');
  if (minutes < 60) return t('activeBlock.timeLeftMin', { minutes });
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest
    ? t('activeBlock.timeLeftHourMin', { hours, minutes: rest })
    : t('activeBlock.timeLeftHour', { hours });
}

// ─── Style constants ──────────────────────────────────────────────────────────

const activeWrap =
  'relative flex items-center gap-2 overflow-hidden mx-2 my-1.5 px-3 py-2 sm:gap-3 sm:mx-3 sm:my-2 sm:px-4 sm:py-3 shrink-0 rounded-[var(--r-sm)]';

// Same check as the day list's rows: an empty ring in the item's colour that fills mint on hover.
const tickBtn = cn(
  'relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-[1.5px]',
  'text-[14px] font-extrabold text-transparent cursor-pointer transition-all',
  'hover:border-[var(--mint)] hover:bg-[var(--mint)] hover:text-[var(--on-mint)]',
  'focus-visible:border-[var(--mint)] focus-visible:bg-[var(--mint)] focus-visible:text-[var(--on-mint)]',
);
