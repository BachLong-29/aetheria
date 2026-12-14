'use client';

import { useSyncExternalStore } from 'react';

const TICK_MS = 30_000;

let current = Date.now();
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  if (listeners.size === 0) {
    current = Date.now();
    timer = setInterval(() => {
      current = Date.now();
      listeners.forEach((l) => l());
    }, TICK_MS);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer !== undefined) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

/**
 * The current time, refreshed twice a minute. One shared timer serves every card that reads it,
 * so a long list does not start a timer per card; none runs while nothing is on screen. The
 * server render gets the time the module loaded, which the first client tick replaces.
 */
export function useMinuteClock(): Date {
  const ms = useSyncExternalStore(
    subscribe,
    () => current,
    () => current,
  );
  return new Date(ms);
}
