/** Selection of task ids for bulk actions. Every helper returns a new Set. */

export function toggleId(selected: ReadonlySet<string>, id: string): Set<string> {
  const next = new Set(selected);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

/** True only when the page has rows and every one of them is selected. */
export function allSelected(selected: ReadonlySet<string>, pageIds: readonly string[]): boolean {
  return pageIds.length > 0 && pageIds.every((id) => selected.has(id));
}

/** Header checkbox: select the whole page, or clear it when it is already all selected. */
export function toggleAll(selected: ReadonlySet<string>, pageIds: readonly string[]): Set<string> {
  const next = new Set(selected);
  if (allSelected(selected, pageIds)) pageIds.forEach((id) => next.delete(id));
  else pageIds.forEach((id) => next.add(id));
  return next;
}

/** Forget ids that are no longer on screen, so a delete never reaches a row the user cannot see. */
export function pruneSelection(
  selected: ReadonlySet<string>,
  pageIds: readonly string[],
): Set<string> {
  const visible = new Set(pageIds);
  return new Set([...selected].filter((id) => visible.has(id)));
}
