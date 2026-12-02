import { decideLanguageSync } from './language-sync';

describe('decideLanguageSync', () => {
  it('does nothing once this session has already synced', () => {
    expect(decideLanguageSync({ saved: 'vi', current: 'en', synced: true })).toBe('none');
  });

  it('switches to the account language when it differs from the page', () => {
    expect(decideLanguageSync({ saved: 'vi', current: 'en', synced: false })).toBe('apply');
  });

  it('does nothing when the page already shows the account language', () => {
    expect(decideLanguageSync({ saved: 'th', current: 'th', synced: false })).toBe('none');
  });

  it('keeps the language the visitor picked before signing in when the account has none', () => {
    expect(decideLanguageSync({ saved: undefined, current: 'vi', synced: false })).toBe('adopt');
  });

  it('ignores a saved value that is not a supported language', () => {
    expect(decideLanguageSync({ saved: 'fr', current: 'en', synced: false })).toBe('adopt');
  });
});
