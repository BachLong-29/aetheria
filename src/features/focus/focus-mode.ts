/**
 * Where a focus session stands, as the screen draws it:
 * `idle` not started, `focus` running, `paused` started and stopped, `done` ran to zero.
 */
export type FocusMode = 'idle' | 'focus' | 'paused' | 'done';

/** Works out the mode from the shared timer and whether it is counting down for this entry. */
export function focusMode(input: {
  mine: boolean;
  running: boolean;
  remaining: number;
  total: number;
}): FocusMode {
  if (!input.mine) return 'idle';
  if (input.remaining === 0) return 'done';
  if (input.running) return 'focus';
  return input.remaining < input.total ? 'paused' : 'idle';
}

/** `MM:SS`, zero-padded. */
export function clock(totalSeconds: number): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(Math.floor(totalSeconds / 60))}:${two(totalSeconds % 60)}`;
}
