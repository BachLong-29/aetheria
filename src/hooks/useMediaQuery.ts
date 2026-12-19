'use client';

import { useEffect, useState } from 'react';

/**
 * A tablet gets the phone's UI whole: a window up to 1200px wide (an iPad in either orientation,
 * or a desktop window resized to one), or a touchscreen up to 1400px (an iPad Pro 12.9"). The same
 * rule as the breakpoint variants in `globals.css`.
 */
export const TABLET_QUERY = '(max-width: 1200px), ((pointer: coarse) and (max-width: 1400px))';

/** The desktop layout: everything that is not a tablet. */
export const DESKTOP_QUERY =
  '(min-width: 1201px) and (not ((pointer: coarse) and (max-width: 1400px)))';

/** `max-width: <px>` as the phone-UI rules read it: narrow, or a tablet. */
export const narrowerThan = (px: number): string => `(max-width: ${px}px), ${TABLET_QUERY}`;

/**
 * Whether a CSS media query currently matches.
 *
 * False on the server and on the first client render, then the real value — so markup that
 * depends on it hydrates the same as the server sent it and settles one effect later.
 */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    const list = window.matchMedia(query);
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener('change', update);
    return () => list.removeEventListener('change', update);
  }, [query]);

  return matches;
}
