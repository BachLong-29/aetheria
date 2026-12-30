'use client';

import { useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTranslations } from 'next-intl';
import { AnimatePresence, motion, useDragControls } from 'framer-motion';

import { cn } from '@/libs/utils';

import { shouldDismiss } from './peek-sheet';

/** `accent` at `pct`% over whatever is behind: the card's colour, in strengths. */
const tint = (accent: string, pct: number) => `color-mix(in oklab, ${accent} ${pct}%, transparent)`;

export interface PeekFact {
  /** A single glyph, drawn in the accent colour. */
  glyph: ReactNode;
  label: string;
  value: ReactNode;
}

export interface PeekAction {
  key: string;
  glyph: ReactNode;
  label: string;
  /** A small line under the label, for an action whose short label needs its verb. */
  hint?: string;
  /** Read aloud in place of the label, when the label alone is not the whole action. */
  ariaLabel?: string;
  onPress: () => void;
}

export interface PeekSheetProps {
  open: boolean;
  onClose: () => void;
  /** Any CSS colour. The border, the wash over the card, the icon tile and the tiles all take it. */
  accent: string;
  /** Drawn inside a rounded tile at the head of the card. */
  icon?: ReactNode;
  /** A line above the title, in the code font (a time range, say). */
  eyebrow?: ReactNode;
  title: string;
  /** Strikes the title through and mutes it. */
  done?: boolean;
  /** Chips under the head; see `PeekChip`. */
  tags?: ReactNode;
  note?: string;
  /** 0–100. Omit for none. */
  progress?: number;
  /** Shown two to a row, with no table lines between. */
  facts?: PeekFact[];
  /** Equal-width tiles along the bottom. */
  actions?: PeekAction[];
  /** Anything else, between the facts and the actions. */
  children?: ReactNode;
}

/**
 * A detail card that rises from the bottom edge, ported from the app's Quest Peek: a floating
 * card with a 10px margin, the entry's colour washed over it, a head (icon tile, eyebrow, title),
 * chips, a note, a progress bar, four-ish facts in two columns, and a row of action tiles.
 *
 * It rises and scales in together with the scrim, and leaves the same way in reverse. The ✕,
 * Escape, or a downward drag or flick (see `shouldDismiss`) closes it. The drag starts from the
 * head only, so the body underneath can still scroll with a finger — a drag listener on the whole
 * card would take every touch the scroll needed.
 */
export function PeekSheet({
  open,
  onClose,
  accent,
  icon,
  eyebrow,
  title,
  done = false,
  tags,
  note,
  progress,
  facts = [],
  actions = [],
  children,
}: PeekSheetProps) {
  const t = useTranslations('common');
  const dragControls = useDragControls();
  // Portalled to <body>, which does not exist while the page is rendered on the server.
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [open, onClose]);

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[1000] flex flex-col justify-end" role="presentation">
          <motion.div
            className="absolute inset-0 bg-[var(--scrim,rgba(3,2,8,0.7))]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            aria-hidden="true"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className={card}
            style={{ borderColor: tint(accent, 40) }}
            initial={{ y: 80, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 80, opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            drag="y"
            dragListener={false}
            dragControls={dragControls}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => {
              if (shouldDismiss(info.offset.y, info.velocity.y)) onClose();
            }}
          >
            {/* The entry's colour, washed over the card. */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{ backgroundColor: tint(accent, 8) }}
            />

            <div className="relative flex max-h-[80dvh] flex-col gap-4 overflow-y-auto overscroll-contain p-[18px]">
              <div
                className="flex touch-none items-center gap-3.5"
                onPointerDown={(e) => dragControls.start(e)}
              >
                {icon && (
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[var(--r-lg)] text-[26px] leading-none"
                    style={{ backgroundColor: tint(accent, 18), color: accent }}
                  >
                    {icon}
                  </div>
                )}
                <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
                  {eyebrow && (
                    <span className="text-[12px] text-[var(--text-md)] [font-family:var(--f-mono)]">
                      {eyebrow}
                    </span>
                  )}
                  <span
                    className={cn(
                      'break-words text-[22px] font-bold leading-tight [font-family:var(--f-title)]',
                      done ? 'text-[var(--text-md)] line-through' : 'text-[var(--text-hi)]',
                    )}
                  >
                    {title}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  // Not the start of a drag: the head under it is the sheet's handle.
                  onPointerDown={(e) => e.stopPropagation()}
                  aria-label={t('modal.close')}
                  className="flex h-8 w-8 shrink-0 items-center justify-center self-start rounded-[var(--r-sm)] text-[13px] text-[var(--text-lo)] hover:bg-[var(--panel2)] hover:text-[var(--text-hi)]"
                >
                  ✕
                </button>
              </div>

              {tags && <div className="flex flex-wrap items-center gap-2">{tags}</div>}

              {note && (
                <p className="whitespace-pre-line text-[14px] leading-[23px] text-[var(--text-md)]">
                  {note}
                </p>
              )}

              {progress != null && (
                <div
                  className="h-1.5 overflow-hidden rounded-full bg-[var(--border)]"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(progress)}
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.min(100, Math.max(0, progress))}%`,
                      backgroundColor: accent,
                    }}
                  />
                </div>
              )}

              {facts.length > 0 && (
                <dl className="grid grid-cols-2 gap-y-4">
                  {facts.map((fact) => (
                    <div key={fact.label} className="flex min-w-0 items-center gap-2.5">
                      <div
                        className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[var(--r-md)] text-[15px] leading-none"
                        style={{ backgroundColor: tint(accent, 13), color: accent }}
                      >
                        {fact.glyph}
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col gap-px">
                        <dt className="text-[10px] uppercase tracking-[0.2em] text-[var(--text-lo)] [font-family:var(--f-title)]">
                          {fact.label}
                        </dt>
                        <dd className="truncate text-[14px] font-medium text-[var(--text-hi)]">
                          {fact.value}
                        </dd>
                      </div>
                    </div>
                  ))}
                </dl>
              )}

              {children}

              {actions.length > 0 && (
                <div className="flex gap-2.5">
                  {actions.map(({ key, glyph, label, hint, ariaLabel, onPress }) => (
                    <button
                      key={key}
                      type="button"
                      aria-label={ariaLabel ?? label}
                      onClick={onPress}
                      className="flex min-h-[68px] min-w-0 flex-1 flex-col items-center justify-center gap-1.5 rounded-[var(--r-lg)] border px-1.5 py-2.5 transition-transform active:scale-[0.97]"
                      style={{ borderColor: tint(accent, 25), backgroundColor: tint(accent, 12) }}
                    >
                      <span className="text-[20px] leading-none" style={{ color: accent }}>
                        {glyph}
                      </span>
                      {/* One line for every tile, so the row stays level. */}
                      <span className="max-w-full truncate text-[12px] font-medium leading-[14px] text-[var(--text-hi)]">
                        {label}
                      </span>
                      {hint && (
                        <span className="-mt-1 max-w-full truncate text-[10px] text-[var(--text-lo)]">
                          {hint}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/** A small outlined chip for the row under the head — a source, a status. */
export function PeekChip({ color, children }: { color?: string; children: ReactNode }) {
  return (
    <span
      className="rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] [font-family:var(--f-title)]"
      style={
        color
          ? { color, borderColor: tint(color, 45), backgroundColor: tint(color, 10) }
          : { color: 'var(--text-md)', borderColor: 'var(--border)' }
      }
    >
      {children}
    </span>
  );
}

const card = cn(
  'relative mx-2.5 mb-[calc(10px+env(safe-area-inset-bottom))] overflow-hidden',
  'rounded-[var(--r-xl)] border bg-[var(--bg-2)] sm:mx-auto sm:w-full sm:max-w-[480px]',
);
