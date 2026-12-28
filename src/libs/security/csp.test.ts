import { buildCsp } from './csp';

const directive = (csp: string, name: string): string[] => {
  const found = csp.split('; ').find((part) => part.startsWith(`${name} `) || part === name);
  return found ? found.split(' ').slice(1) : [];
};

const prod = { nonce: 'abc123', isDev: false };

describe('buildCsp', () => {
  it('runs only scripts carrying the nonce, and what they load', () => {
    const scripts = directive(buildCsp(prod), 'script-src');

    expect(scripts).toContain("'nonce-abc123'");
    expect(scripts).toContain("'strict-dynamic'");
    expect(scripts).not.toContain("'unsafe-inline'");
    expect(scripts).not.toContain("'unsafe-eval'");
  });

  it('allows eval only in development, where React needs it', () => {
    const csp = buildCsp({ ...prod, isDev: true });

    expect(directive(csp, 'script-src')).toContain("'unsafe-eval'");
    expect(csp).not.toContain('upgrade-insecure-requests');
  });

  it('forbids framing, plugins and base or form hijacking', () => {
    const csp = buildCsp(prod);

    expect(directive(csp, 'frame-ancestors')).toEqual(["'none'"]);
    expect(directive(csp, 'object-src')).toEqual(["'none'"]);
    expect(directive(csp, 'base-uri')).toEqual(["'self'"]);
    expect(directive(csp, 'form-action')).toEqual(["'self'"]);
    expect(csp).toContain('upgrade-insecure-requests');
  });

  it('allows the images and fonts the app loads', () => {
    const csp = buildCsp(prod);

    expect(directive(csp, 'img-src')).toEqual(
      expect.arrayContaining([
        "'self'",
        'blob:',
        'data:',
        'https://res.cloudinary.com',
        'https://*.googleusercontent.com',
      ]),
    );
    expect(directive(csp, 'style-src')).toContain('https://fonts.googleapis.com');
    expect(directive(csp, 'font-src')).toContain('https://fonts.gstatic.com');
  });

  it('lets requests reach an API on another origin, by origin only', () => {
    const csp = buildCsp({ ...prod, apiUrl: 'https://api.example.com/api/v1' });

    expect(directive(csp, 'connect-src')).toContain('https://api.example.com');
  });

  it('ignores a relative or missing API URL', () => {
    const expected = ["'self'", 'https://accounts.google.com/gsi/'];

    expect(directive(buildCsp({ ...prod, apiUrl: '/api/v1' }), 'connect-src')).toEqual(expected);
    expect(directive(buildCsp(prod), 'connect-src')).toEqual(expected);
  });

  it('allows the app to frame its own pages, such as the Living mode world', () => {
    expect(directive(buildCsp(prod), 'frame-src')).toContain("'self'");
  });
});
