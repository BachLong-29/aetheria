import { useCallback, useRef, useState, type UIEvent } from 'react';

/** Scroll distance, accumulated in one direction, that counts as reading down. */
const DOWN_DISTANCE = 6;
/** The header returns only at the very top; this much from it still counts as being there (px). */
const TOP_EDGE = 2;
/**
 * Folding gives the list back the height of everything that folds with it (the progress block and
 * the day strip, well over 100px). The list must overflow by more than that, or the fold lets it
 * fit, the browser clamps it to the top, and the next scroll event reads that as "back at the top"
 * and unfolds: the header then flips back and forth as the list is touched.
 */
const MIN_OVERFLOW = 260;
/** Folding the header moves the scroll offset; that echo is not read as a gesture for this long (ms). */
const SETTLE_MS = 400;

/**
 * Folds a header away while a list is read downward and brings it back only once the list is
 * scrolled all the way up: scrolling up a little to re-read a row must not push the header back
 * over the list. Give `onScroll` to the scrolling element and read `collapsed` to size the header. A change of
 * `resetKey` (another day, a different list) unfolds it: the new list may be too short to scroll,
 * and a folded header could then never be reached again.
 */
export function useCollapseOnScroll(resetKey: string) {
  const [collapsed, setCollapsed] = useState(false);
  const [seenKey, setSeenKey] = useState(resetKey);
  if (seenKey !== resetKey) {
    setSeenKey(resetKey);
    setCollapsed(false);
  }

  // `anchor` is where the current direction of travel began, so a slow scroll adds up instead of
  // being judged one small step at a time.
  const last = useRef({ top: 0, anchor: 0, dir: 0, until: 0 });

  const onScroll = useCallback(
    (e: UIEvent<HTMLElement>) => {
      const el = e.currentTarget;
      const top = el.scrollTop;
      const state = last.current;
      const dir = top > state.top ? 1 : top < state.top ? -1 : 0;
      if (dir !== 0 && dir !== state.dir) {
        state.anchor = state.top;
        state.dir = dir;
      }
      state.top = top;
      if (Date.now() < state.until) return;

      const settle = () => {
        state.until = Date.now() + SETTLE_MS;
        state.anchor = top;
      };
      if (!collapsed) {
        const room = el.scrollHeight - el.clientHeight;
        if (top > 24 && top - state.anchor > DOWN_DISTANCE && room > MIN_OVERFLOW) {
          settle();
          setCollapsed(true);
        }
      } else if (top <= TOP_EDGE) {
        settle();
        setCollapsed(false);
      }
    },
    [collapsed],
  );

  return { collapsed, onScroll };
}
