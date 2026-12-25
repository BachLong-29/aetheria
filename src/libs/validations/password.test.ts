import { passwordChecks } from './password';

describe('passwordChecks', () => {
  it('marks each rule on its own', () => {
    expect(passwordChecks('')).toEqual({ length: false, upper: false, digit: false });
    expect(passwordChecks('abcdefgh')).toEqual({ length: true, upper: false, digit: false });
    expect(passwordChecks('Ab1')).toEqual({ length: false, upper: true, digit: true });
    expect(passwordChecks('Abcdefg1')).toEqual({ length: true, upper: true, digit: true });
  });
});
