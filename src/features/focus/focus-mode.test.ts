import { clock, focusMode } from './focus-mode';

const base = { mine: true, running: false, remaining: 1500, total: 1500 };

describe('focusMode', () => {
  it('is idle for an entry the timer is not counting for', () => {
    expect(focusMode({ ...base, mine: false, running: true, remaining: 10 })).toBe('idle');
  });

  it('follows the timer', () => {
    expect(focusMode(base)).toBe('idle');
    expect(focusMode({ ...base, running: true })).toBe('focus');
    expect(focusMode({ ...base, remaining: 900 })).toBe('paused');
    expect(focusMode({ ...base, remaining: 0 })).toBe('done');
    expect(focusMode({ ...base, running: true, remaining: 0 })).toBe('done');
  });
});

describe('clock', () => {
  it('pads minutes and seconds', () => {
    expect(clock(1500)).toBe('25:00');
    expect(clock(65)).toBe('01:05');
    expect(clock(0)).toBe('00:00');
  });
});
