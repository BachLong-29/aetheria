'use client';

import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslations } from 'next-intl';

import { DESKTOP_QUERY, useMediaQuery } from '@/hooks/useMediaQuery';
import { usePathname } from '@/i18n/navigation';
import { cn } from '@/libs/utils';
import { useUIStore } from '@/stores/ui.store';

import {
  clampCenterY,
  FAB_SIZE,
  layoutFor,
  menuCells,
  parsePosition,
  sideMargin,
  snapPosition,
  type FabPosition,
} from './fab-position';

const STORAGE_KEY = 'aetheria:fab-position';
const POSITION_EVENT = 'aetheria:fab-position-change';
/** Movement under this many px is still a tap, not the start of a drag. */
const DRAG_THRESHOLD = 6;
/** How long the button stays fully visible after a touch, with no hover to say it is in use. */
const AWAKE_MS = 3000;
/** The slide into the edge after a drop. */
const SETTLE_MS = 180;

function subscribePosition(notify: () => void) {
  window.addEventListener('storage', notify);
  window.addEventListener(POSITION_EVENT, notify);
  return () => {
    window.removeEventListener('storage', notify);
    window.removeEventListener(POSITION_EVENT, notify);
  };
}

function readPosition(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    // Storage can be blocked; the button then just starts in its corner each time.
    return null;
  }
}

function subscribeResize(notify: () => void) {
  window.addEventListener('resize', notify);
  return () => window.removeEventListener('resize', notify);
}

/** The window's size; 0 on the server, where the button keeps its default corner. */
function useScreen() {
  const vw = useSyncExternalStore(
    subscribeResize,
    () => window.innerWidth,
    () => 0,
  );
  const vh = useSyncExternalStore(
    subscribeResize,
    () => window.innerHeight,
    () => 0,
  );
  const desktop = useMediaQuery(DESKTOP_QUERY);
  return { vw, vh, desktop };
}

interface DragState {
  /** Where the button's centre is while it is held, or sliding into its edge. */
  x: number;
  y: number;
  settling: boolean;
}

/**
 * The one place to create something, on a phone.
 *
 * The topbar's left cluster had grown to five icons in the corner hardest for
 * a thumb to reach. Creating moved here instead: bottom-right is where the
 * thumb already rests, and one button can hold all three things worth
 * capturing in a hurry.
 *
 * At every width. It began as the phone's answer to a crowded topbar, and the
 * desktop menu it replaced opened against the right edge of the window and was
 * clipped by it. One place to create something, wherever you are.
 *
 * It can be dragged. Dropped, it slides to the nearest side edge and remembers where, so it can be
 * parked out of the way of whatever the page puts in that corner. At rest it fades back; hover,
 * focus, a touch or an open menu bring it to full strength, like iOS's AssistiveTouch.
 */
export function QuickCreateFab() {
  const t = useTranslations('dashboard');
  const [open, setOpen] = useState(false);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [awake, setAwake] = useState(false);
  const awakeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const grip = useRef<{
    id: number;
    startX: number;
    startY: number;
    centerX: number;
    centerY: number;
    moved: boolean;
    /** The latest point while held, so a drop reads it rather than a possibly stale render. */
    x: number;
    y: number;
  } | null>(null);
  // A drag ends in a click on the button; this keeps that click from toggling the menu.
  const swallowClick = useRef(false);

  const saved = parsePosition(useSyncExternalStore(subscribePosition, readPosition, () => null));
  const screen = useScreen();

  const wake = () => {
    setAwake(true);
    if (awakeTimer.current) clearTimeout(awakeTimer.current);
    awakeTimer.current = setTimeout(() => setAwake(false), AWAKE_MS);
  };
  useEffect(
    () => () => {
      if (awakeTimer.current) clearTimeout(awakeTimer.current);
      if (settleTimer.current) clearTimeout(settleTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const openNotes = useUIStore((s) => s.openNotes);
  const openAssistant = useUIStore((s) => s.openAssistant);
  const openQuickAddTask = useUIStore((s) => s.openQuickAddTask);
  const openQuickAddQuest = useUIStore((s) => s.openQuickAddQuest);
  const openQuickAddHabit = useUIStore((s) => s.openQuickAddHabit);
  const openQuickAddTransaction = useUIStore((s) => s.openQuickAddTransaction);
  const openLivingMode = useUIStore((s) => s.openLivingMode);

  // Profile keeps a fixed save bar along the bottom edge (ProfilePage.tsx),
  // and the button would land on top of its right-hand button. That bar is
  // permanent, unlike a toast, so the button stands down there.
  const pathname = usePathname();
  if (pathname.startsWith('/profile')) return null;

  const actions = [
    {
      key: 'living',
      icon: '🏡',
      label: t('quickAddMenu.living'),
      run: openLivingMode,
      shortcut: undefined,
    },
    // On /assistant the page already is the chat, so the entry is left out there.
    ...(pathname.startsWith('/assistant')
      ? []
      : [
          {
            key: 'assistant',
            icon: '✨',
            label: t('quickAddMenu.assistant'),
            run: openAssistant,
            shortcut: undefined,
          },
        ]),
    { key: 'note', icon: '✎', label: t('quickAddMenu.note'), run: openNotes, shortcut: undefined },
    {
      key: 'task',
      icon: '📋',
      label: t('quickAddMenu.task'),
      run: openQuickAddTask,
      shortcut: '⌘⇧Q',
    },
    {
      key: 'quest',
      icon: '✦',
      label: t('quickAddMenu.quest'),
      run: openQuickAddQuest,
      shortcut: undefined,
    },
    {
      key: 'habit',
      icon: '⚡',
      label: t('quickAddMenu.habit'),
      run: openQuickAddHabit,
      shortcut: undefined,
    },
    {
      key: 'transaction',
      icon: '💰',
      label: t('quickAddMenu.transaction'),
      run: openQuickAddTransaction,
      shortcut: '⌘⇧E',
    },
  ];

  const pick = (run: () => void) => {
    setOpen(false);
    run();
  };

  function commit(next: FabPosition) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Not saved; the button still stays where it was dropped for this visit.
    }
    window.dispatchEvent(new Event(POSITION_EVENT));
  }

  function onPointerDown(e: PointerEvent<HTMLButtonElement>) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    swallowClick.current = false;
    // A second grab during the slide into the edge takes over from it.
    if (settleTimer.current) {
      clearTimeout(settleTimer.current);
      settleTimer.current = null;
    }
    const box = e.currentTarget.getBoundingClientRect();
    grip.current = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      centerX: box.left + box.width / 2,
      centerY: box.top + box.height / 2,
      moved: false,
      x: box.left + box.width / 2,
      y: box.top + box.height / 2,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    wake();
  }

  function onPointerMove(e: PointerEvent<HTMLButtonElement>) {
    const g = grip.current;
    if (!g || g.id !== e.pointerId) return;
    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;
    if (!g.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    if (!g.moved) {
      g.moved = true;
      setOpen(false);
    }
    const half = FAB_SIZE / 2;
    g.x = Math.min(Math.max(g.centerX + dx, half), screen.vw - half);
    g.y = Math.min(Math.max(g.centerY + dy, half), screen.vh - half);
    setDrag({ x: g.x, y: g.y, settling: false });
  }

  function onPointerEnd(e: PointerEvent<HTMLButtonElement>) {
    const g = grip.current;
    if (!g || g.id !== e.pointerId) return;
    grip.current = null;
    wake();
    if (!g.moved) return;

    swallowClick.current = true;
    const next = snapPosition({ x: g.x, y: g.y, ...screen });
    // Slide into the edge, then hand over to the saved position.
    const margin = sideMargin(screen);
    setDrag({
      x: next.side === 'left' ? margin + FAB_SIZE / 2 : screen.vw - margin - FAB_SIZE / 2,
      y: clampCenterY(next.yFrac * screen.vh, screen),
      settling: true,
    });
    // A keyboard click after a mouse drag has no pointerdown to clear the flag, so it expires.
    setTimeout(() => {
      swallowClick.current = false;
    }, 0);
    settleTimer.current = setTimeout(() => {
      settleTimer.current = null;
      commit(next);
      setDrag(null);
    }, SETTLE_MS);
  }

  // Where the button sits: held or sliding, saved, or its default corner.
  const layout = saved && screen.vw > 0 ? layoutFor(saved, screen) : null;
  const side = drag ? (drag.x < screen.vw / 2 ? 'left' : 'right') : (layout?.side ?? 'right');
  const margin = sideMargin(screen);
  const placed: React.CSSProperties | undefined = drag
    ? {
        left: drag.x - FAB_SIZE / 2,
        top: drag.y - FAB_SIZE / 2,
        right: 'auto',
        bottom: 'auto',
        transition: drag.settling
          ? `left ${SETTLE_MS}ms ease-out, top ${SETTLE_MS}ms ease-out`
          : 'none',
      }
    : layout
      ? {
          [layout.side]: margin,
          [layout.anchor]: layout.offset,
        }
      : undefined;
  const bright = open || drag !== null || awake;
  // The panel grows out of the corner the button sits in.
  const origin = `${side === 'left' ? '0%' : '100%'} ${layout?.anchor === 'top' ? '0%' : '100%'}`;
  // Where the button was, growing toward the side with room: up in the lower half, down in the upper.
  const edge = layout ?? {
    side: 'right' as const,
    anchor: 'bottom' as const,
    offset: screen.desktop ? 24 : 92,
  };
  // The button is hidden while the menu is open, so the panel takes its place.
  const gap = edge.offset;
  const panelPlace: React.CSSProperties = {
    [edge.side]: margin,
    [edge.anchor]: gap,
    // A short window scrolls the panel rather than letting it run off the screen.
    maxHeight: Math.max(120, screen.vh - gap - 16),
    transformOrigin: origin,
  };
  const cells = menuCells(actions.length);
  const rows = Math.max(1, ...cells.map((c) => c.row));

  return (
    <>
      {/* Catches the next tap anywhere, so the dial never needs an X of its own. */}
      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-30 bg-black/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            aria-label={t('quickAddMenu.ariaLabel')}
            className={panel}
            style={panelPlace}
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.5 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          >
            <div
              className="grid grid-cols-3 gap-1"
              style={{ gridTemplateRows: `repeat(${rows}, 84px)` }}
            >
              {actions.map((action, i) => (
                <button
                  key={action.key}
                  type="button"
                  role="menuitem"
                  onClick={() => pick(action.run)}
                  className={cell}
                  style={{ gridRow: cells[i]?.row, gridColumn: cells[i]?.col }}
                >
                  <span className="text-[28px] leading-none">{action.icon}</span>
                  <span className="text-[12px] leading-tight">{action.label}</span>
                  {/* Only a wide layout has a keyboard; this is where the shortcuts are taught. */}
                  {action.shortcut && (
                    <span className="hidden font-[var(--f-mono)] text-[9px] tracking-[0.1em] text-[var(--text-dim)] sm:block">
                      {action.shortcut}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className={cn(layout || drag ? stackFree : stack)} style={placed}>
        <button
          type="button"
          onClick={(e) => {
            // `detail` is 0 for a keyboard-activated click, which is never the end of a drag.
            if (swallowClick.current && e.detail !== 0) {
              swallowClick.current = false;
              return;
            }
            setOpen((v) => !v);
            wake();
          }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          aria-expanded={open}
          aria-haspopup="menu"
          aria-label={t('quickAddMenu.ariaLabel')}
          className={cn(
            fab,
            'touch-none select-none',
            bright ? 'opacity-100' : 'opacity-40 hover:opacity-100 focus-visible:opacity-100',
            drag && 'cursor-grabbing',
            // The menu stands in for it while open, so it goes at once (no fade); it fades back on close.
            open && 'pointer-events-none scale-50 opacity-0 transition-none',
          )}
        >
          ＋
        </button>
      </div>
    </>
  );
}

/**
 * Lifted clear of the mobile bottom nav, which floats over the foot of the
 * dashboard — at `bottom-4` the button would be buried under it on the page
 * most likely to be open. The wide layout has no such bar, so it sits lower.
 */
const stack =
  'fixed right-4 bottom-[calc(92px+env(safe-area-inset-bottom))] z-40 wide:right-6 wide:bottom-6';

/** The same box once the button has been placed by hand: position comes from inline styles. */
const stackFree = 'fixed z-40';

const fab = cn(
  'flex h-12 w-12 items-center justify-center rounded-full',
  'border border-[var(--gold)] bg-[var(--panel)] text-[20px] leading-none text-[var(--gold)]',
  'shadow-[0_6px_20px_rgba(0,0,0,0.45),0_0_16px_var(--gold-glow)] transition-[transform,opacity] duration-300',
  'active:scale-95',
);

/** A dark translucent square, like the iOS menu, set against the button. */
const panel = cn(
  'fixed z-40 w-[min(320px,calc(100vw-32px))] overflow-y-auto rounded-[28px] p-3',
  'border border-[var(--border)] bg-[color-mix(in_oklab,var(--panel)_82%,transparent)]',
  'shadow-[0_20px_60px_rgba(0,0,0,0.55)] backdrop-blur-xl',
);

const cell = cn(
  'flex flex-col items-center justify-center gap-1.5 rounded-2xl px-1 text-center',
  'text-[var(--text-hi)] transition-colors hover:bg-white/10 active:bg-white/15',
);
