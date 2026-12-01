import { shouldTryRefresh } from './refresh-policy';

describe('shouldTryRefresh', () => {
  it('refreshes for a protected page when only the refresh cookie is left', () => {
    expect(shouldTryRefresh('/dashboard', false, true)).toBe(true);
    expect(shouldTryRefresh('/finance/budget', false, true)).toBe(true);
  });

  it('also refreshes on /login, so a returning user lands in the app instead of on the form', () => {
    expect(shouldTryRefresh('/login', false, true)).toBe(true);
  });

  it('leaves the other public pages alone', () => {
    expect(shouldTryRefresh('/', false, true)).toBe(false);
    expect(shouldTryRefresh('/register', false, true)).toBe(false);
    expect(shouldTryRefresh('/forgot-password', false, true)).toBe(false);
  });

  it('does not refresh while the access cookie is still there', () => {
    expect(shouldTryRefresh('/dashboard', true, true)).toBe(false);
    expect(shouldTryRefresh('/login', true, true)).toBe(false);
  });

  it('does not refresh without a refresh cookie', () => {
    expect(shouldTryRefresh('/dashboard', false, false)).toBe(false);
    expect(shouldTryRefresh('/login', false, false)).toBe(false);
  });

  it('ignores a trailing slash', () => {
    expect(shouldTryRefresh('/login/', false, true)).toBe(true);
    expect(shouldTryRefresh('/register/', false, true)).toBe(false);
  });
});
