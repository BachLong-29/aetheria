import { allSelected, pruneSelection, toggleAll, toggleId } from './task-selection';

describe('task selection', () => {
  it('toggleId adds a missing id and removes a present one without mutating', () => {
    const start = new Set(['a']);
    const added = toggleId(start, 'b');
    expect([...added].sort()).toEqual(['a', 'b']);
    expect([...start]).toEqual(['a']);
    expect([...toggleId(added, 'a')]).toEqual(['b']);
  });

  it('allSelected is false for an empty page and for a partial selection', () => {
    expect(allSelected(new Set(), [])).toBe(false);
    expect(allSelected(new Set(['a']), ['a', 'b'])).toBe(false);
    expect(allSelected(new Set(['a', 'b']), ['a', 'b'])).toBe(true);
  });

  it('toggleAll selects every id when some are missing, and clears when all are selected', () => {
    expect([...toggleAll(new Set(['a']), ['a', 'b', 'c'])].sort()).toEqual(['a', 'b', 'c']);
    expect(toggleAll(new Set(['a', 'b']), ['a', 'b']).size).toBe(0);
  });

  it('toggleAll keeps selections that belong to other pages when clearing', () => {
    expect([...toggleAll(new Set(['a', 'b', 'x']), ['a', 'b'])]).toEqual(['x']);
  });

  it('pruneSelection drops ids that are no longer listed', () => {
    expect([...pruneSelection(new Set(['a', 'x']), ['a', 'b'])]).toEqual(['a']);
  });
});
