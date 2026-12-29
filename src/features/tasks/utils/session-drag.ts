/**
 * Tasks whose card can be dragged to another day: with exactly one session, the card, the
 * session and the task's start date all mean the same day. Pass the sessions of every date.
 */
export function singleSessionTaskIds(
  blocks: { sourceId: string; duration: number }[],
): Set<string> {
  const counts = new Map<string, number>();
  for (const b of blocks) {
    if (b.duration > 0) counts.set(b.sourceId, (counts.get(b.sourceId) ?? 0) + 1);
  }
  return new Set([...counts].filter(([, count]) => count === 1).map(([id]) => id));
}

/**
 * A task's dates once its only session is dragged to `day`. The end date is the deadline: it
 * stays put, unless the task is a one-day task or the session is dropped past it.
 */
export function datesAfterSessionDrag(
  task: { startDate?: string; endDate?: string },
  day: string,
): { startDate: string; endDate?: string } {
  const { startDate, endDate } = task;
  if (!endDate) return { startDate: day };
  const moves = endDate === startDate || day > endDate;
  return { startDate: day, endDate: moves ? day : endDate };
}
