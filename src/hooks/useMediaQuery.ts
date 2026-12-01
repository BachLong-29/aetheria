'use client';

import { useEffect, useState } from 'react';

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
