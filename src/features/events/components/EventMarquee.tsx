'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, useAnimationFrame, useMotionValue, useReducedMotion } from 'framer-motion';
import { useTranslations } from 'next-intl';

import { Icon } from '@/components/common/Icon';
import { useTheme } from '@/components/providers/ThemeProvider';
import { todayISO } from '@/features/tasks/utils/date.utils';
import { Link } from '@/i18n/navigation';
import { cn } from '@/libs/utils';
import type { EventOccurrence } from '@/types';

import { useEventOccurrences } from '../hooks/useEvents';
import { isEventLive, LIVE_TICK_MS } from '../utils/live';

/** Pixels per second the strip travels — slow enough to read while walking past. */
const SCROLL_SPEED = 36;

/**
 * Guard against a pathological repeat count when a single pass is very narrow
 * (one short event on a wide screen).
 */
const MAX_PASSES = 24;

/**
 * A strip under the topbar listing today's events on a loop.
 *
 * Events also stay in the week view; this is an extra glance, not a move.
 */
export function EventMarquee() {
  const t = useTranslations('events');
  const reduceMotion = useReducedMotion();

  // Held in state rather than recomputed per render so the query key only
  // changes when the day actually rolls over.
  const [today, setToday] = useState(todayISO);

  // A tab left open past midnight would otherwise keep yesterday on screen.
  useEffect(() => {
    const now = new Date();
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const timer = setTimeout(
      () => setToday(todayISO()),
      // A second of slack so the clock has certainly ticked over.
      nextMidnight.getTime() - now.getTime() + 1000,
    );
    return () => clearTimeout(timer);
  }, [today]);

  const { data: events = [] } = useEventOccurrences(today, today);

  // Coarse on purpose: a minute either side of an event starting is invisible
  // to a reader, and this re-renders the whole strip.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), LIVE_TICK_MS);
    return () => clearInterval(timer);
  }, []);

  const anyLive = events.some((occ) => isEventLive(occ, now));

  const x = useMotionValue(0);
  const shellRef = useRef<HTMLDivElement>(null);
  const passRef = useRef<HTMLDivElement>(null);
  const paused = useRef(false);
  const [passWidth, setPassWidth] = useState(0);
  const [shellWidth, setShellWidth] = useState(0);

  // Scrolling exactly one pass lands on the start of the next one, so the reset
  // is invisible — but only if enough passes are laid out to cover the strip.
  useEffect(() => {
    const pass = passRef.current;
    const shell = shellRef.current;
    if (!pass || !shell) return;

    const measure = () => {
      setPassWidth(pass.scrollWidth);
      setShellWidth(shell.clientWidth);
    };
    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(pass);
    observer.observe(shell);
    return () => observer.disconnect();
  }, [events]);

  // One pass fills the visible strip, plus one more to feed the wrap. Two was
  // not enough: a short list left most of a wide strip empty.
  const passes = passWidth > 0 ? Math.min(MAX_PASSES, Math.ceil(shellWidth / passWidth) + 1) : 2;

  useAnimationFrame((_, delta) => {
    if (paused.current || reduceMotion || passWidth === 0) return;
    const next = x.get() - (delta / 1000) * SCROLL_SPEED;
    x.set(next <= -passWidth ? next + passWidth : next);
  });

  // Nothing today — the strip disappears rather than sitting there empty.
  if (events.length === 0) return null;

  return (
    <div
      ref={shellRef}
      data-app-header
      className={cn(
        'relative shrink-0 border-b border-[var(--border)] bg-[var(--panel2)]',
        // Phones and tablets have no strip, like the app: the header stands on its own.
        'max-[1025px]:hidden',
        // By day the aurora is light on light; a faint violet wash under the
        // strip gives it something to glow against.
        anyLive &&
          'bg-[color-mix(in_oklab,var(--violet)_7%,var(--panel2))] dark:bg-[var(--panel2)]',
        // Without motion the strip cannot carry content past the edge on its
        // own, so it hands scrolling back to the reader.
        reduceMotion ? 'overflow-x-auto' : 'overflow-hidden',
      )}
      aria-label={t('marquee.ariaLabel')}
      onMouseEnter={() => (paused.current = true)}
      onMouseLeave={() => (paused.current = false)}
    >
      {/* Something is on air — the strip's two edges catch light. Kept off the
          words themselves so the times stay legible while they scroll past. */}
      {anyLive && <AuroraEdge reduceMotion={reduceMotion} />}

      <motion.div className="flex w-max" style={{ x: reduceMotion ? 0 : x }}>
        <EventRun ref={passRef} events={events} />
        {/* Repeats exist only to keep the strip full — the reader sees one list. */}
        {!reduceMotion &&
          Array.from({ length: passes - 1 }, (_, i) => (
            <EventRun key={i} events={events} aria-hidden />
          ))}
      </motion.div>
    </div>
  );
}

function EventRun({
  ref,
  events,
  'aria-hidden': ariaHidden,
}: {
  ref?: React.Ref<HTMLDivElement>;
  events: EventOccurrence[];
  'aria-hidden'?: boolean;
}) {
  const t = useTranslations('events');

  return (
    <div ref={ref} className="flex shrink-0 items-center" aria-hidden={ariaHidden}>
      {events.map((occ) => (
        <Link
          key={occ.id}
          href="/manage/events"
          tabIndex={ariaHidden ? -1 : undefined}
          className={cn(
            'flex shrink-0 items-center gap-1.5 px-4 py-1.5 text-[11px] no-underline',
            // Light only: a halo in the panel colour cuts each word out of the
            // aurora behind it. Night text already stands off a dark strip.
            '[text-shadow:0_0_3px_var(--panel),0_0_6px_var(--panel),0_0_10px_var(--panel)] dark:[text-shadow:none]',
            'transition-colors hover:bg-[oklch(0.74_0.17_85_/_0.06)]',
          )}
        >
          <span className="text-[13px] leading-none">
            <Icon icon={occ.icon} />
          </span>
          <span className="font-bold tracking-[0.04em] text-[var(--gold)] [font-family:var(--f-title)]">
            {occ.allDay ? t('marquee.allDay') : occ.startTime}
          </span>
          <span className="text-[var(--text-dim)]">·</span>
          {/* By day the strip is a busy pastel; mid-grey sinks into it, so the
              title takes the darkest ink and a little weight. */}
          <span className="whitespace-nowrap font-medium text-[var(--text-hi)] dark:font-normal dark:text-[var(--text-mid)]">
            {occ.title}
          </span>
        </Link>
      ))}
    </div>
  );
}

/** The swirl's colour run — cool, warm, cool — so the loop never lands on a seam. */
const AURORA =
  'linear-gradient(90deg, var(--cyan), var(--mint), var(--gold), var(--rose), var(--violet), var(--cyan))';

/**
 * Where the sparks sit along an edge, in percent. Deliberately uneven: spaced
 * evenly they read as a dotted rule rather than as stray light.
 */
const SPARKS = [6, 19, 34, 52, 68, 81, 93];

/** Sparks are not all the same white — the art scatters a few tinted ones. */
const SPARK_TINTS = ['var(--text-hi)', 'var(--gold)', 'var(--cyan)', 'var(--violet)'];

/**
 * A drifting aurora along the top and bottom rules of the strip.
 *
 * Three layers per edge, each carrying the same gradient at a different speed:
 * a hairline for the drawn outline, a blurred ribbon that breathes behind it,
 * and a halftone of dots for texture. Because the speeds never divide into one
 * another the colours keep sliding past each other, which is what makes the
 * band look like it is flowing rather than being dragged sideways in one piece.
 * Sparks ride the line on top.
 */
function AuroraEdge({ reduceMotion }: { reduceMotion: boolean | null }) {
  // The ribbon is tuned for a night sky. On a light strip the same opacity
  // washes out, so by day it breathes stronger.
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === 'dark';
  const glow = dark ? [0.28, 0.55, 0.28] : [0.4, 0.75, 0.4];
  const still = dark ? 0.4 : 0.7;
  const flow = (seconds: number) =>
    reduceMotion
      ? {}
      : {
          animate: { backgroundPosition: ['0% 50%', '200% 50%'] },
          transition: { duration: seconds, repeat: Infinity, ease: 'linear' as const },
        };

  return (
    <>
      {(['top', 'bottom'] as const).map((edge) => (
        <span
          key={edge}
          aria-hidden
          // Column-reverse on the bottom edge keeps the hairline against the
          // outside and the glow inside the bar, mirroring the top.
          className={cn(
            'pointer-events-none absolute inset-x-0 flex',
            edge === 'top' ? 'flex-col' : 'flex-col-reverse',
          )}
          style={{ [edge]: 0 }}
        >
          {/* The drawn line — thin and fully saturated, like the ink outline
              around the ribbons. */}
          <motion.span
            className="block h-[3px] w-full shrink-0 [background-size:200%_100%] dark:h-[2px]"
            style={{ backgroundImage: AURORA }}
            {...flow(9)}
          />

          {/* The ribbon: same colours blurred wide, travelling the other way and
              breathing, so the pair never moves as one block. */}
          <motion.span
            className="block h-[9px] w-full shrink-0 blur-[5px] [background-size:200%_100%]"
            style={{ backgroundImage: AURORA }}
            animate={
              reduceMotion
                ? { opacity: still }
                : { backgroundPosition: ['200% 50%', '0% 50%'], opacity: glow }
            }
            transition={
              reduceMotion
                ? undefined
                : {
                    backgroundPosition: { duration: 14, repeat: Infinity, ease: 'linear' },
                    opacity: { duration: 5, repeat: Infinity, ease: 'easeInOut' },
                  }
            }
          />

          {/* Halftone — the dotted shading in the art. The mask is an alpha
              stencil, not a colour: what shows through is still the gradient. */}
          <motion.span
            className="block h-[10px] w-full shrink-0 opacity-25 [background-size:200%_100%]"
            style={{
              backgroundImage: AURORA,
              maskImage: DOT_MASK,
              maskSize: '7px 7px',
              WebkitMaskImage: DOT_MASK,
              WebkitMaskSize: '7px 7px',
            }}
            {...flow(23)}
          />

          {/* Stray light riding the line. Motion is the whole point of a spark,
              so under reduced motion they simply stay away. */}
          {!reduceMotion &&
            SPARKS.map((left, i) => {
              const tint = SPARK_TINTS[i % SPARK_TINTS.length];
              return (
                <motion.span
                  key={left}
                  className="absolute block h-[7px] w-[7px]"
                  style={{
                    [edge]: -2,
                    left: `${left}%`,
                    background: tint,
                    clipPath: SPARK_SHAPE,
                    filter: `drop-shadow(0 0 3px ${tint})`,
                  }}
                  animate={{
                    opacity: [0, 1, 0],
                    scale: [0.3, 1, 0.3],
                    rotate: [0, 90],
                    y: edge === 'top' ? [0, -3, 0] : [0, 3, 0],
                  }}
                  transition={{
                    duration: 2.2 + i * 0.35,
                    delay: i * 0.45,
                    repeat: Infinity,
                    repeatDelay: 1.2,
                    ease: 'easeInOut',
                  }}
                />
              );
            })}
        </span>
      ))}
    </>
  );
}

/** A four-point sparkle, pinched at the waist so the arms taper. */
const SPARK_SHAPE =
  'polygon(50% 0%, 58% 42%, 100% 50%, 58% 58%, 50% 100%, 42% 58%, 0% 50%, 42% 42%)';

/** Black here is opacity, not ink — `mask-image` reads the alpha channel. */
const DOT_MASK = 'radial-gradient(circle at center, #000 0.9px, transparent 1.1px)';
