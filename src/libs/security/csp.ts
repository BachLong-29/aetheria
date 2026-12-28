interface CspOptions {
  /** Fresh for every request: whoever can guess it can run a script. */
  nonce: string;
  isDev: boolean;
  /** `NEXT_PUBLIC_API_URL`, in case the API is served from another origin. */
  apiUrl?: string;
}

const GOOGLE_SIGN_IN = 'https://accounts.google.com/gsi/';

function originOf(url?: string): string[] {
  return url && /^https?:\/\//.test(url) ? [new URL(url).origin] : [];
}

/**
 * The Content-Security-Policy for a page. A new external source (CDN, image host, font,
 * embed) has to be listed here or the browser blocks it.
 */
export function buildCsp({ nonce, isDev, apiUrl }: CspOptions): string {
  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    // 'strict-dynamic' lets a trusted script load the next one, and ignores host lists.
    // React needs eval in development only.
    'script-src': [
      "'self'",
      `'nonce-${nonce}'`,
      "'strict-dynamic'",
      ...(isDev ? ["'unsafe-eval'"] : []),
    ],
    // Inline styles stay allowed: React `style` props and framer-motion write attributes,
    // which a nonce cannot cover.
    'style-src': [
      "'self'",
      "'unsafe-inline'",
      'https://fonts.googleapis.com',
      `${GOOGLE_SIGN_IN}style`,
    ],
    'font-src': ["'self'", 'https://fonts.gstatic.com'],
    'img-src': [
      "'self'",
      'blob:',
      'data:',
      'https://res.cloudinary.com',
      'https://*.googleusercontent.com',
    ],
    'connect-src': ["'self'", ...originOf(apiUrl), GOOGLE_SIGN_IN],
    // 'self' is the Living mode world, an iframe from public/.
    'frame-src': ["'self'", GOOGLE_SIGN_IN],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'none'"],
    // Not in development: a phone testing over the LAN speaks plain http.
    ...(isDev ? {} : { 'upgrade-insecure-requests': [] }),
  };

  return Object.entries(directives)
    .map(([name, sources]) => [name, ...sources].join(' '))
    .join('; ');
}
