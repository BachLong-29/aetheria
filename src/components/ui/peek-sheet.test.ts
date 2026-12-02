import { DISMISS_DISTANCE, DISMISS_VELOCITY, shouldDismiss } from './peek-sheet';

describe('shouldDismiss', () => {
  it('keeps the sheet when it is dragged only a little and slowly', () => {
    expect(shouldDismiss(DISMISS_DISTANCE, 0)).toBe(false);
  });

  it('closes it once dragged past the distance', () => {
    expect(shouldDismiss(DISMISS_DISTANCE + 1, 0)).toBe(true);
  });

  it('closes it on a fast downward flick, however short', () => {
    expect(shouldDismiss(10, DISMISS_VELOCITY + 1)).toBe(true);
  });

  it('ignores an upward drag or flick', () => {
    expect(shouldDismiss(-200, -2000)).toBe(false);
  });
});
