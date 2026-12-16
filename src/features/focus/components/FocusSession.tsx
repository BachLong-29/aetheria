'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { useLocale, useTranslations } from 'next-intl';

import { Icon } from '@/components/common/Icon';
import { Button } from '@/components/ui/Button';
import { useToggleHabitLog } from '@/features/dashboard/hooks/useToggleHabitLog';
import { useToggleTaskLog } from '@/features/dashboard/hooks/useToggleTaskLog';
import { XPToast } from '@/features/dashboard/components/feedback/XPToast';
import { useUpdateQuestStatus } from '@/features/dashboard/hooks/useUpdateQuestStatus';
import { useUpdateTask } from '@/features/dashboard/hooks/useUpdateTask';
import { COLOR_VAR } from '@/features/tasks/data/mock';
import { usePathname } from '@/i18n/navigation';
import { apiClient } from '@/libs/axios';
import { cn } from '@/libs/utils';
import { FOCUS_TOTAL_SECONDS, useFocusStore } from '@/stores/focus.store';
import { useRewardStore } from '@/stores/reward.store';
import { useUIStore } from '@/stores/ui.store';
import type { ApiResponse, ProgressReward, TaskLog } from '@/types';

import { clock, focusMode } from '../focus-mode';
import { FocusRing } from './FocusRing';
import { NightBackdrop } from './NightBackdrop';

/** How long the digits take to count up to the full length when the screen opens. */
const COUNT_UP_MS = 1100;
const subscribeNever = () => () => {};

/** Seconds left on the shared timer, re-read every second while it runs. */
function useRemaining(): number {
  const endsAt = useFocusStore((s) => s.endsAt);
  const stored = useFocusStore((s) => s.remainingSeconds);
  const pause = useFocusStore((s) => s.pause);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (endsAt === null) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [endsAt]);

  // `now` can be a moment stale right after a start; the stored value is the true remaining time
  // at that moment, so it caps the result.
  const remaining =
    endsAt === null ? stored : Math.max(0, Math.min(stored, Math.ceil((endsAt - now) / 1000)));

  // A session that reaches zero stops itself rather than counting past it.
  useEffect(() => {
    if (endsAt !== null && remaining === 0) pause();
  }, [endsAt, remaining, pause]);

  return remaining;
}

/** Counts from 0 to `target` once, on mount — the timer winding itself up. */
function useCountUp(target: number): number {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    let frame = 0;
    const start = Date.now() + 450;
    const step = () => {
      const k = Math.min(1, Math.max(0, (Date.now() - start) / COUNT_UP_MS));
      setShown(Math.round(target * (1 - Math.pow(1 - k, 3))));
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return shown;
}

/**
 * The app's focus screen on the web: one entry, full screen, with the shared 25-minute timer.
 * Starting it turns the screen to night; closing it leaves the session running, with a small
 * pill to come back by.
 */
export function FocusSession() {
  // The store is read from localStorage, which the server does not have.
  const mounted = useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );
  return mounted ? <FocusScreen /> : null;
}

function FocusScreen() {
  const t = useTranslations('focus');
  const tTask = useTranslations('tasks');
  const locale = useLocale();
  const item = useFocusStore((s) => s.item);
  const open = useFocusStore((s) => s.open);
  const timerItem = useFocusStore((s) => s.timerItem);
  const running = useFocusStore((s) => s.endsAt !== null);
  const { close, reopen, start, pause, reset, setDone } = useFocusStore.getState();
  const remaining = useRemaining();

  // The Dashboard and Tasks pages raise their own XP toast, above this screen; anywhere else the
  // screen has to say what was paid itself.
  const pathname = usePathname();
  const pageToasts = pathname.startsWith('/dashboard') || pathname.startsWith('/tasks');
  const addToast = useUIStore((s) => s.addToast);
  const [paid, setPaid] = useState<ProgressReward | null>(null);
  const clearPaid = useCallback(() => setPaid(null), []);
  useEffect(() => {
    if (!open || pageToasts) return;
    return useRewardStore.subscribe((state, previous) => {
      const reward = state.event?.reward;
      if (!reward || state.event === previous.event) return;
      if (reward.xp > 0 || reward.coins > 0) setPaid(reward);
    });
  }, [open, pageToasts]);

  const updateTask = useUpdateTask();
  const updateQuest = useUpdateQuestStatus();
  const toggleHabit = useToggleHabitLog();
  const toggleTaskLog = useToggleTaskLog();
  const saving =
    updateTask.isPending ||
    updateQuest.isPending ||
    toggleHabit.isPending ||
    toggleTaskLog.isPending;

  const mine = !!item && timerItem?.id === item.id;
  const mode = focusMode({ mine, running, remaining, total: FOCUS_TOTAL_SECONDS });
  const night = mode !== 'idle';
  const live = mode === 'focus' || mode === 'paused';

  // "Breathe in / out" every four seconds while the session runs.
  const [breathIn, setBreathIn] = useState(true);
  useEffect(() => {
    if (mode !== 'focus') return;
    const id = setInterval(() => setBreathIn((v) => !v), 4000);
    return () => clearInterval(id);
  }, [mode]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, close]);

  if (!open) {
    // Only a session that has begun is worth keeping in sight, whichever card was last looked at.
    if (!timerItem || remaining === FOCUS_TOTAL_SECONDS) return null;
    return (
      <button type="button" className={pill} onClick={reopen}>
        <span aria-hidden="true">{running ? '●' : '‖'}</span>
        <span className="tabular-nums">{clock(remaining)}</span>
        <span className="max-w-[120px] truncate font-normal">{timerItem.title}</span>
      </button>
    );
  }
  if (!item) return null;

  const progress = mode === 'idle' ? 0 : 1 - remaining / FOCUS_TOTAL_SECONDS;
  const accent = COLOR_VAR[item.color ?? ''] ?? 'var(--gold)';
  const statusKey = item.taskStatus === 'in_progress' ? 'inProgress' : item.taskStatus;
  const status =
    mode === 'focus'
      ? t(breathIn ? 'breatheIn' : 'breatheOut')
      : mode === 'done'
        ? t('done')
        : t('paused');
  const statusFact = item.done
    ? t('statusDone')
    : mode === 'focus'
      ? t('inFocus')
      : mode === 'paused'
        ? t('paused')
        : t('statusPlanned');
  const time = item.startTime
    ? [item.startTime, item.endTime].filter(Boolean).join(' – ')
    : t('allDay');
  const [y = 1970, m = 1, d = 1] = item.date.split('-').map(Number);
  const dateLabel = new Date(y, m - 1, d).toLocaleDateString(locale, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  async function toggleComplete() {
    if (!item?.sourceId) return;
    const next = !item.done;
    setDone(next);
    const rollback = {
      onError: () => setDone(!next),
      // Nothing is paid twice, so a re-tick still says it landed.
      onSuccess: (data: unknown) => {
        if (next && !(data as { reward?: ProgressReward } | null | undefined)?.reward) {
          addToast({ type: 'success', message: t('completed') });
        }
      },
    };
    if (item.source === 'quest') {
      updateQuest.mutate({ id: item.sourceId, done: next }, rollback);
    } else if (item.source === 'habit') {
      toggleHabit.mutate({ habitId: item.sourceId, date: item.date, done: next }, rollback);
    } else if (item.isMultiDay) {
      // The log is a toggle and this screen's copy of `done` may be old: flip only if the
      // server does not already say what is wanted.
      const { data } = await apiClient.get<ApiResponse<TaskLog[]>>(`/task-logs?date=${item.date}`);
      if (data.data?.some((log) => log.taskId === item.sourceId) !== next) {
        toggleTaskLog.mutate({ taskId: item.sourceId, date: item.date }, rollback);
      } else if (next) {
        addToast({ type: 'success', message: t('completed') });
      }
    } else {
      updateTask.mutate({ id: item.sourceId, status: next ? 'done' : 'todo' }, rollback);
    }
  }

  const muted = night ? 'text-[#8f8cb0]' : 'text-[var(--text-lo)]';
  const ink = night ? 'text-[#f2f0ff]' : 'text-[var(--text-hi)]';
  const dim = cn(
    'transition-[opacity,translate] duration-500',
    live && 'translate-y-2.5 opacity-45',
  );
  const primary = t(
    mode === 'focus'
      ? 'pause'
      : mode === 'paused'
        ? 'resume'
        : mode === 'done'
          ? 'restart'
          : 'start',
  );

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('title')}
      className="focus-open fixed inset-0 z-[900] bg-[var(--bg)]"
    >
      <NightBackdrop on={night} />
      <div className="relative flex h-full flex-col overflow-y-auto">
        <header className="flex shrink-0 items-center px-2 pt-2">
          <button type="button" className={backBtn} onClick={close} aria-label={t('back')}>
            <Icon icon="ArrowLeft" />
          </button>
          <h2
            className={cn(
              'flex-1 text-center text-[15px] font-bold tracking-[0.06em] transition-colors duration-700 [font-family:var(--f-title)]',
              ink,
            )}
          >
            {t('title')}
          </h2>
          <span className="w-11" />
        </header>

        {/* On its side the screen splits in two, as the app does: the timer on the left, all
            about the entry on the right with the completion button on the bottom edge. */}
        <div className="flex flex-1 flex-col gap-[18px] p-[18px] md:landscape:min-h-0 md:landscape:flex-row md:landscape:pt-1">
          <div
            className="focus-enter flex flex-col md:landscape:order-first md:landscape:flex-1 max-md:order-2 portrait:order-2"
            style={{ animationDelay: '60ms' }}
          >
            <div
              className={cn(
                'flex flex-1 flex-col items-center justify-between gap-[18px] rounded-[20px] border p-[18px] pt-5 transition-[translate,scale,background-color,border-color] duration-700',
                live && '-translate-y-1.5 scale-[1.02] md:landscape:scale-100',
                night && 'border-[#9a6bff59]! bg-[#1c143a8c]',
              )}
              style={
                night
                  ? undefined
                  : {
                      background: `color-mix(in oklab, ${accent} 8%, transparent)`,
                      borderColor: `color-mix(in oklab, ${accent} 25%, transparent)`,
                    }
              }
            >
              <div className="relative my-auto aspect-square w-full max-w-[240px]">
                <FocusRing
                  pct={progress}
                  mode={mode}
                  second={(FOCUS_TOTAL_SECONDS - remaining) % 60}
                  night={night}
                  accent={accent}
                />
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5">
                  <Digits
                    seconds={mode === 'idle' ? null : remaining}
                    className={ink}
                    blink={mode === 'focus' && remaining % 2 === 1}
                  />
                  <span className="flex items-center gap-1.5">
                    {mode === 'focus' && (
                      <span className="relative h-[7px] w-[7px] rounded-full bg-[#9a6bff]">
                        <span className="focus-ping absolute inset-0 rounded-full bg-[#9a6bff]" />
                      </span>
                    )}
                    <span
                      key={status}
                      className={cn(
                        'focus-enter text-[10px] font-bold uppercase tracking-[0.24em] [font-family:var(--f-title)]',
                        mode === 'focus'
                          ? 'text-[#9a6bff]'
                          : mode === 'done'
                            ? 'text-[#4fe3a8]'
                            : muted,
                      )}
                    >
                      {status}
                    </span>
                  </span>
                </div>
              </div>

              <div className="grid w-full grid-cols-2 gap-3">
                <Button
                  variant="ghost"
                  className={cn(
                    focusBtn,
                    night && 'border-[#413a6e]! bg-[#26204699] text-[#f2f0ff] hover:bg-[#2e2652]',
                  )}
                  onClick={mine ? reset : undefined}
                >
                  {t(mode === 'idle' ? 'reset' : 'end')}
                </Button>
                <Button
                  variant="violet"
                  className={cn(
                    focusBtn,
                    live
                      ? 'border-[#9a6bff99]! bg-[linear-gradient(135deg,#4a28a8,#6a3fd6)]'
                      : 'focus-sheen border-transparent! bg-[linear-gradient(135deg,#4a28a8,#9a6bff)]',
                  )}
                  onClick={mode === 'focus' ? pause : start}
                >
                  {primary}
                </Button>
              </div>
            </div>
          </div>

          {/* `contents` upright, so the entry sits above the timer and its facts below it. */}
          <div className="contents md:landscape:flex md:landscape:min-h-0 md:landscape:flex-1 md:landscape:flex-col md:landscape:gap-4 md:landscape:overflow-y-auto">
            <div className="focus-enter order-1 flex shrink-0 items-center gap-3.5">
              <span className="relative h-[52px] w-[52px] shrink-0">
                <span
                  aria-hidden="true"
                  className={cn(
                    'focus-spin absolute -inset-[3px] rounded-[17px] bg-[linear-gradient(135deg,#9a6bff,#d9a93a,transparent_70%,#9a6bff)] transition-opacity duration-500',
                    live ? 'opacity-100' : 'opacity-0',
                  )}
                />
                <span
                  className={cn(
                    'relative flex h-full w-full items-center justify-center rounded-[14px] border text-[26px] transition-colors duration-700',
                    night && 'border-[#9a6bff66]! bg-[#1b1438]',
                  )}
                  style={
                    night
                      ? undefined
                      : {
                          background: `color-mix(in oklab, ${accent} 12%, var(--bg))`,
                          borderColor: `color-mix(in oklab, ${accent} 35%, transparent)`,
                        }
                  }
                >
                  <Icon icon={item.icon} />
                </span>
              </span>
              <div className="min-w-0 flex-1">
                <div className={cn('text-[11px] tabular-nums [font-family:var(--f-mono)]', muted)}>
                  {time}
                </div>
                <div
                  className={cn(
                    'text-[20px] font-bold leading-tight transition-colors duration-700 [font-family:var(--f-title)]',
                    ink,
                    item.done && 'line-through',
                  )}
                >
                  {item.title}
                </div>
                <div className="mt-1 flex flex-wrap gap-2">
                  <span
                    className={cn(
                      chip,
                      night
                        ? 'border-[#413a6e]! text-[#c9c6e4]'
                        : 'border-[color-mix(in_oklab,var(--cyan)_45%,transparent)]! text-[var(--cyan)]',
                    )}
                  >
                    {t(`source.${item.source}`)}
                  </span>
                  {statusKey && (
                    <span className={cn(chip, night && 'border-[#413a6e]! text-[#c9c6e4]')}>
                      {tTask(`taskAllView.status.${statusKey}`)}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <dl
              className={cn('focus-enter order-3 grid shrink-0 grid-cols-2 gap-4', dim)}
              style={{ animationDelay: '120ms' }}
            >
              {[
                { glyph: '▦', label: t('date'), value: dateLabel },
                { glyph: '◷', label: t('time'), value: time },
                {
                  glyph: '⏱',
                  label: t('estimate'),
                  value: item.minutes ? `${item.minutes}m` : '—',
                },
                { glyph: '◉', label: t('status'), value: statusFact },
              ].map((fact) => (
                <div key={fact.label} className="flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className={cn(
                      'flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-[15px]',
                      night && 'bg-[#2e2652b3]',
                    )}
                    style={{
                      color: accent,
                      background: night
                        ? undefined
                        : `color-mix(in oklab, ${accent} 13%, transparent)`,
                    }}
                  >
                    {fact.glyph}
                  </span>
                  <div className="min-w-0">
                    <dt
                      className={cn(
                        'text-[9px] font-bold uppercase tracking-[0.16em] [font-family:var(--f-title)]',
                        muted,
                      )}
                    >
                      {fact.label}
                    </dt>
                    <dd className={cn('truncate text-[13px]', ink)}>{fact.value}</dd>
                  </div>
                </div>
              ))}
            </dl>

            {item.note && (
              <p
                className={cn(
                  'order-4 whitespace-pre-line text-[14px] leading-relaxed',
                  night ? 'text-[#c9c6e4]' : 'text-[var(--text-mid)]',
                  dim,
                )}
              >
                {item.note}
              </p>
            )}

            {/* Out of the way while a session is on. */}
            <div
              className={cn(
                'order-5 mt-auto shrink-0 transition-[opacity,translate] duration-500',
                live && 'pointer-events-none translate-y-6 opacity-0',
              )}
            >
              <Button
                variant="success"
                className={cn(focusBtn, 'w-full text-white')}
                onClick={toggleComplete}
                disabled={saving || live}
              >
                {item.done ? t('questComplete') : t('complete')}
              </Button>
            </div>
          </div>
        </div>
      </div>
      {paid && <XPToast xp={paid.xp} coins={paid.coins} onDone={clearPaid} />}
    </div>,
    document.body,
  );
}

/** The timer's digits: a digit that changes drops in, the colon blinks while it counts. */
function Digits({
  seconds,
  className,
  blink,
}: {
  /** `null` before a session: the digits wind up from zero to the full length. */
  seconds: number | null;
  className: string;
  blink: boolean;
}) {
  const wound = useCountUp(FOCUS_TOTAL_SECONDS);
  const text = clock(seconds ?? wound);
  return (
    <span
      role="timer"
      aria-label={text}
      className={cn(
        'flex text-[46px] font-bold leading-[52px] [font-family:var(--f-title)]',
        className,
      )}
    >
      {text.split('').map((ch, i) =>
        ch === ':' ? (
          <span key="colon" className={cn('w-3.5 text-center', blink && 'opacity-25')}>
            :
          </span>
        ) : (
          <span
            // Re-keyed by what it shows, so a digit that changes drops in again.
            key={seconds === null ? i : `${i}-${ch}`}
            className={cn('min-w-[29px] text-center', seconds !== null && 'focus-drop')}
          >
            {ch}
          </span>
        ),
      )}
    </span>
  );
}

const pill =
  'fixed left-3 bottom-[calc(84px+env(safe-area-inset-bottom))] z-40 flex cursor-pointer items-center gap-2 rounded-full border border-[#9a6bff]! bg-[#0e0a22] px-3.5 py-2 text-[12px] font-bold text-[#f2f0ff] shadow-[var(--sh-3)] min-[1025px]:bottom-6';
const backBtn =
  'flex h-11 w-11 cursor-pointer items-center justify-center text-[32px] text-[var(--gold)] transition-[scale] active:scale-90';
const chip =
  'inline-block rounded-full border border-[var(--border)] px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em] text-[var(--text-mid)] [font-family:var(--f-title)]';
/** The design system's button at the app's focus size, sinking a little while held. */
const focusBtn = 'h-[52px] rounded-[var(--r-md)] active:scale-[0.97]';
