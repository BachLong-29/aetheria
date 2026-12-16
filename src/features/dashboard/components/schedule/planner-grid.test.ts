import { monthGrid, shiftMonth } from './planner-grid';

describe('monthGrid', () => {
  it('starts on Monday and pads both ends', () => {
    const grid = monthGrid('2026-12-17');
    expect(grid).toHaveLength(5);
    expect(grid[0]?.[0]).toBe('2026-11-30');
    expect(grid[4]?.[6]).toBe('2027-01-03');
  });
});

describe('shiftMonth', () => {
  it('clamps to the shorter month and crosses years', () => {
    expect(shiftMonth('2027-01-31', 1)).toBe('2027-02-28');
    expect(shiftMonth('2026-12-17', 1)).toBe('2027-01-17');
  });
});
