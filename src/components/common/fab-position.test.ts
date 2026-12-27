import { clampCenterY, layoutFor, menuCells, parsePosition, snapPosition } from './fab-position';

const PHONE = { vw: 390, vh: 800 };
const DESKTOP = { vw: 1440, vh: 900 };

describe('snapPosition', () => {
  it('sticks to the nearest side edge', () => {
    expect(snapPosition({ x: 60, y: 400, ...PHONE }).side).toBe('left');
    expect(snapPosition({ x: 330, y: 400, ...PHONE }).side).toBe('right');
  });

  it('treats the exact middle as the right edge, where the button starts', () => {
    expect(snapPosition({ x: 195, y: 400, ...PHONE }).side).toBe('right');
  });

  it('keeps the dropped height as a fraction of the screen', () => {
    expect(snapPosition({ x: 330, y: 400, ...PHONE }).yFrac).toBeCloseTo(0.5);
  });

  it('keeps the button clear of the top bar and the bottom nav', () => {
    const high = snapPosition({ x: 330, y: -50, ...PHONE });
    const low = snapPosition({ x: 330, y: 5000, ...PHONE });
    expect(high.yFrac * PHONE.vh).toBeGreaterThanOrEqual(clampCenterY(-50, PHONE) - 0.001);
    expect(low.yFrac * PHONE.vh).toBeLessThanOrEqual(PHONE.vh - 90);
  });
});

describe('clampCenterY', () => {
  it('leaves the bottom nav free on a phone but not on a wide screen', () => {
    expect(PHONE.vh - clampCenterY(5000, PHONE)).toBeGreaterThan(
      DESKTOP.vh - clampCenterY(5000, DESKTOP),
    );
  });

  it('is never above the top reserve', () => {
    expect(clampCenterY(-100, PHONE)).toBeGreaterThanOrEqual(60);
  });
});

describe('layoutFor', () => {
  it('anchors to the bottom in the lower half so the menu opens upward', () => {
    const l = layoutFor({ side: 'right', yFrac: 0.75 }, PHONE);
    expect(l.anchor).toBe('bottom');
    expect(l.side).toBe('right');
  });

  it('anchors to the top in the upper half so the menu opens downward', () => {
    expect(layoutFor({ side: 'left', yFrac: 0.2 }, PHONE).anchor).toBe('top');
  });

  it('puts the button where the fraction says, centre to centre', () => {
    const l = layoutFor({ side: 'right', yFrac: 0.25 }, PHONE);
    expect(l.offset + 24).toBeCloseTo(clampCenterY(0.25 * PHONE.vh, PHONE));
  });

  it('re-clamps after the screen shrinks, so it cannot end up off screen', () => {
    const l = layoutFor({ side: 'right', yFrac: 0.95 }, { vw: 390, vh: 400 });
    expect(l.offset).toBeGreaterThanOrEqual(0);
  });
});

describe('parsePosition', () => {
  it('reads a saved position', () => {
    expect(parsePosition('{"side":"left","yFrac":0.4}')).toEqual({ side: 'left', yFrac: 0.4 });
  });

  it.each([
    [null],
    [''],
    ['not json'],
    ['{"side":"top","yFrac":0.4}'],
    ['{"side":"left","yFrac":"x"}'],
    ['{"side":"left","yFrac":2}'],
    ['{"side":"left"}'],
    ['[]'],
  ])('rejects %p, so the button falls back to its default corner', (raw) => {
    expect(parsePosition(raw)).toBeNull();
  });
});

describe('menuCells', () => {
  it('lays six entries out like the iOS menu: top middle, two sides, then the bottom row', () => {
    expect(menuCells(6)).toEqual([
      { row: 1, col: 2 },
      { row: 2, col: 1 },
      { row: 2, col: 3 },
      { row: 3, col: 1 },
      { row: 3, col: 2 },
      { row: 3, col: 3 },
    ]);
  });

  it('lays five entries with the bottom middle left empty', () => {
    expect(menuCells(5)).toEqual([
      { row: 1, col: 2 },
      { row: 2, col: 1 },
      { row: 2, col: 3 },
      { row: 3, col: 1 },
      { row: 3, col: 3 },
    ]);
  });

  it('puts seven entries around the middle, which is left to the button', () => {
    const cells = menuCells(7);
    expect(cells).toHaveLength(7);
    expect(cells).not.toContainEqual({ row: 2, col: 2 });
    expect(new Set(cells.map((c) => `${c.row}:${c.col}`)).size).toBe(7);
  });

  it.each([0, 1, 2, 3, 4, 8, 9])(
    'gives %i entries one distinct cell each inside the 3x3 grid',
    (n) => {
      const cells = menuCells(n);
      expect(cells).toHaveLength(n);
      expect(new Set(cells.map((c) => `${c.row}:${c.col}`)).size).toBe(n);
      for (const c of cells) {
        expect(c.row).toBeGreaterThanOrEqual(1);
        expect(c.row).toBeLessThanOrEqual(3);
        expect(c.col).toBeGreaterThanOrEqual(1);
        expect(c.col).toBeLessThanOrEqual(3);
      }
    },
  );
});
