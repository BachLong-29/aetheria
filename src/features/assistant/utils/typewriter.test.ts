import { revealedLength } from './typewriter';

describe('revealedLength', () => {
  it('shows everything when nothing is waiting', () => {
    expect(revealedLength(10, 10, 16)).toBe(10);
  });

  it('types at a steady pace when only a little is waiting', () => {
    // 35 characters a second: about one every other frame.
    const next = revealedLength(0, 5, 1000 / 60);
    expect(next).toBeGreaterThan(0.4);
    expect(next).toBeLessThan(0.8);
  });

  it('speeds up for a big backlog, so it is cleared in a few seconds', () => {
    let shown = 0;
    let frames = 0;
    while (shown < 600 && frames < 1200) {
      shown = revealedLength(shown, 600, 1000 / 60);
      frames++;
    }
    expect(frames / 60).toBeLessThan(4.5);
  });

  it('never goes past the end', () => {
    expect(revealedLength(0, 3, 5000)).toBe(3);
  });
});
