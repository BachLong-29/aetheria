/** Slowest the text is revealed, in characters a second: an easy reading pace. */
const MIN_CPS = 35;
/** A backlog shrinks by most of its size in about this long, however big, so the text never lags far behind. */
const CATCH_UP_SECONDS = 0.9;

/**
 * How many characters of `total` should be showing after `elapsedMs` more, from `shown`.
 * Steady when little is waiting; faster as more piles up, so a big chunk from the model glides
 * in instead of jumping, and a slow one still reads as typing. Fractional: the caller keeps it.
 */
export function revealedLength(shown: number, total: number, elapsedMs: number): number {
  const backlog = total - shown;
  if (backlog <= 0) return total;
  const cps = Math.max(MIN_CPS, backlog / CATCH_UP_SECONDS);
  return Math.min(total, shown + (cps * elapsedMs) / 1000);
}

export type Typewriter = {
  /** Adds text the model just wrote; it is shown a little at a time. */
  push: (delta: string) => void;
  /** Throws away what is queued and shown. */
  reset: () => void;
  /** Resolves once everything pushed is showing (or after `timeoutMs`, or when `signal` aborts). */
  drained: (signal?: AbortSignal, timeoutMs?: number) => Promise<void>;
  dispose: () => void;
};

/**
 * Reveals pushed text smoothly. `onChange` gets the text to show, at most once a frame.
 * With `instant` (reduced motion) text appears as it arrives.
 */
export function createTypewriter(onChange: (text: string) => void, instant = false): Typewriter {
  let target = '';
  let shown = 0;
  let frame: number | null = null;
  let last = 0;
  let emitted = -1;

  const emit = () => {
    const n = Math.floor(shown);
    if (n === emitted) return;
    emitted = n;
    onChange(target.slice(0, n));
  };

  const tick = (now: number) => {
    frame = null;
    shown = revealedLength(shown, target.length, now - last);
    last = now;
    emit();
    if (shown < target.length) frame = requestAnimationFrame(tick);
  };

  const start = () => {
    if (frame !== null) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };

  return {
    push(delta) {
      target += delta;
      if (instant) {
        shown = target.length;
        emit();
      } else start();
    },
    reset() {
      target = '';
      shown = 0;
      emitted = -1;
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      onChange('');
    },
    drained(signal, timeoutMs = 6000) {
      return new Promise((resolve) => {
        const started = Date.now();
        const check = () => {
          // A hidden tab gets no animation frames, so there is nothing to wait for.
          if (
            shown >= target.length ||
            signal?.aborted ||
            document.hidden ||
            Date.now() - started > timeoutMs
          ) {
            resolve();
          } else setTimeout(check, 40);
        };
        check();
      });
    },
    dispose() {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
    },
  };
}
