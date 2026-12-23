import { nextBlank } from './templates';

describe('nextBlank', () => {
  const text = 'Create "…" today at …h';

  it('finds the first blank', () => {
    expect(nextBlank(text)).toEqual([8, 9]);
  });

  it('finds the next one after the caret', () => {
    expect(nextBlank(text, 9)).toEqual([20, 21]);
  });

  it('is null once the blanks are filled', () => {
    expect(nextBlank('Create "Gym" today at 7h')).toBeNull();
    expect(nextBlank(text, 21)).toBeNull();
  });
});
