/** A downward drag past this many pixels closes the sheet. Same as the app's Quest Peek. */
export const DISMISS_DISTANCE = 90;
/** …and so does a downward flick faster than this, in pixels per second, however short. */
export const DISMISS_VELOCITY = 900;

/** Whether a drag that ended at `offsetY` with `velocityY` should close the sheet. */
export function shouldDismiss(offsetY: number, velocityY: number): boolean {
  return offsetY > DISMISS_DISTANCE || velocityY > DISMISS_VELOCITY;
}
