/** Where the floating create button rests: a side edge and a height, kept as a screen fraction. */
export interface FabPosition {
  side: 'left' | 'right';
  /** The button's centre as a fraction of the screen height, 0 (top) to 1 (bottom). */
  yFrac: number;
}

export interface Screen {
  vw: number;
  vh: number;
  /** The desktop layout is on (no bottom nav). Worked out from the width when not given. */
  desktop?: boolean;
}

const isDesktop = ({ vw, desktop }: Screen): boolean => desktop ?? vw >= WIDE_FROM;

export const FAB_SIZE = 48;
/** Width below which the layout is the phone's, with the floating bottom nav. */
export const WIDE_FROM = 1025;
/** Centre may not rise above this: the top bar. */
const TOP_RESERVE = 60;

/** Gap kept between the button and the screen's side edge. */
export const sideMargin = (screen: Screen): number => (isDesktop(screen) ? 24 : 16);

/** Space the button keeps clear at the bottom: the phone's bottom nav, or a small margin. */
const bottomReserve = (screen: Screen): number => (isDesktop(screen) ? 24 : 92);

/** Where a centre height may sit: below the top bar, above the bottom nav. */
export function clampCenterY(y: number, screen: Screen): number {
  const min = TOP_RESERVE;
  const max = Math.max(min, screen.vh - bottomReserve(screen) - FAB_SIZE / 2);
  return Math.min(Math.max(y, min), max);
}

/** The resting place for a button dropped with its centre at (`x`, `y`): the nearest side edge. */
export function snapPosition(drop: Screen & { x: number; y: number }): FabPosition {
  const side = drop.x < drop.vw / 2 ? 'left' : 'right';
  return { side, yFrac: clampCenterY(drop.y, drop) / drop.vh };
}

export interface FabLayout {
  side: 'left' | 'right';
  /** `bottom` in the lower half, so the menu opens upward; `top` in the upper half, downward. */
  anchor: 'top' | 'bottom';
  /** Distance in px from the anchored edge to the button's near edge. */
  offset: number;
}

/** Turns a saved position into CSS anchors for the current screen size. */
export function layoutFor(pos: FabPosition, screen: Screen): FabLayout {
  const center = clampCenterY(pos.yFrac * screen.vh, screen);
  const anchor = center > screen.vh / 2 ? 'bottom' : 'top';
  const offset = anchor === 'top' ? center - FAB_SIZE / 2 : screen.vh - center - FAB_SIZE / 2;
  return { side: pos.side, anchor, offset: Math.max(0, offset) };
}

/** A saved position read back from storage, or null when it is missing or not a valid one. */
export function parsePosition(raw: string | null): FabPosition | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return null;
    const { side, yFrac } = value as Record<string, unknown>;
    if (side !== 'left' && side !== 'right') return null;
    if (typeof yFrac !== 'number' || !Number.isFinite(yFrac) || yFrac < 0 || yFrac > 1) return null;
    return { side, yFrac };
  } catch {
    return null;
  }
}

export interface MenuCell {
  row: 1 | 2 | 3;
  col: 1 | 2 | 3;
}

const SIX: MenuCell[] = [
  { row: 1, col: 2 },
  { row: 2, col: 1 },
  { row: 2, col: 3 },
  { row: 3, col: 1 },
  { row: 3, col: 2 },
  { row: 3, col: 3 },
];

const SEVEN: MenuCell[] = [
  { row: 1, col: 1 },
  { row: 1, col: 2 },
  { row: 2, col: 1 },
  { row: 2, col: 3 },
  { row: 3, col: 1 },
  { row: 3, col: 2 },
  { row: 3, col: 3 },
];

const FIVE: MenuCell[] = [
  { row: 1, col: 2 },
  { row: 2, col: 1 },
  { row: 2, col: 3 },
  { row: 3, col: 1 },
  { row: 3, col: 3 },
];

/**
 * Where each of `count` menu entries sits in the panel. Six, five and seven follow the iOS
 * AssistiveTouch layout (the middle is left for the button; the rest sit around it); any other count
 * just fills the grid row by row, up to nine.
 */
export function menuCells(count: number): MenuCell[] {
  if (count === 7) return SEVEN;
  if (count === 6) return SIX;
  if (count === 5) return FIVE;
  return Array.from({ length: Math.min(Math.max(count, 0), 9) }, (_, i) => ({
    row: (Math.floor(i / 3) + 1) as MenuCell['row'],
    col: ((i % 3) + 1) as MenuCell['col'],
  }));
}
