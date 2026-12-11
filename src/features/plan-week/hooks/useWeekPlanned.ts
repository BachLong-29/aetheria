'use client';

import { useCallback, useSyncExternalStore } from 'react';

import { weekDoneKey } from '../utils/week-plan';

const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

/** Flags kept for this visit when the browser refuses storage, so the page still behaves. */
const memory = new Set<string>();

function read(key: string): boolean {
  if (memory.has(key)) return true;
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return memory.has(key);
  }
}

function write(key: string, done: boolean) {
  try {
    if (done) localStorage.setItem(key, '1');
    else localStorage.removeItem(key);
  } catch {
    if (done) memory.add(key);
  }
  if (!done) memory.delete(key);
  listeners.forEach((l) => l());
}

/**
 * Whether the tour was finished for the week starting `weekStart`. Kept in the browser only; a
 * browser that refuses storage just forgets it when the page closes.
 */
export function useWeekPlanned(weekStart: string): [boolean, (done: boolean) => void] {
  const key = weekDoneKey(weekStart);
  const planned = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => false,
  );
  const set = useCallback((done: boolean) => write(key, done), [key]);
  return [planned, set];
}
