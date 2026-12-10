'use client';

import { useTasks } from './useTasks';

/**
 * True once the task list has loaded (or failed), i.e. the first screen has its content.
 * Requests nobody is looking at yet wait for this so they do not compete with it. It watches the
 * full list, which every screen that uses it already loads, so it adds no request of its own.
 * A failed load counts as ready, so a broken request can never hold the rest back for good.
 */
export function useDayReady(): boolean {
  const { isSuccess, isError } = useTasks();
  return isSuccess || isError;
}
