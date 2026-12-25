'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';

import { LogoMark } from '@/components/common/LogoMark';

import { GoogleSignInButton } from './GoogleSignInButton';
import { LoginForm } from './LoginForm';
import { RegisterForm } from './RegisterForm';
import type { PendingSignup } from '../pending-signup';
import { ThemeChip } from '@/components/common/ThemeChip';

type AuthMode = 'login' | 'register';

/** Third-party sign-in is hidden for now; flip to bring the row back. */
const SHOW_SSO: boolean = false;

interface AuthPanelProps {
  initialMode?: AuthMode;
}

export function AuthPanel({ initialMode = 'login' }: AuthPanelProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [pending, setPending] = useState<PendingSignup | null>(null);
  const [googleError, setGoogleError] = useState(false);
  const t = useTranslations('auth');
  const locale = useLocale();

  return (
    <div className="auth-side">
      <div className="auth-side-top">
        <div className="brand-mini">
          {/* Not `bm-mark`: that rule paints the gradient tile the letter sat
              on, and a component cannot win the specificity tie against
              globals.css. Only its 36px is restated here. */}
          <LogoMark className="h-9 w-9 shrink-0" />
          <div>
            <div className="bm-name">AETHERIA</div>
            <div className="bm-tag">{t('panel.brandTag')}</div>
          </div>
        </div>
        <ThemeChip />
      </div>

      <div className="auth-panel">
        <div className="ap-corner tl" />
        <div className="ap-corner tr" />
        <div className="ap-corner bl" />
        <div className="ap-corner br" />
        <div className="ap-edge edge-t" />
        <div className="ap-edge edge-b" />
        <div className="ap-shimmer" />

        <div className="ap-head">
          <div className="ap-tag">
            <span className="ap-tag-deco">⟡</span>
            {t('panel.gate')}
            <span className="ap-tag-deco flip">⟡</span>
          </div>
          <div className="ap-title">
            {mode === 'login' ? t('panel.welcomeBack') : t('panel.joinRealm')}
          </div>
          <div className="ap-sub">
            {mode === 'login' ? t('panel.loginSub') : t('panel.registerSub')}
          </div>
        </div>

        <div className="mode-toggle" role="tablist">
          <div className={`mt-indicator ${mode === 'login' ? 'pos-login' : 'pos-register'}`} />
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={`mt-btn${mode === 'login' ? ' active' : ''}`}
            onClick={() => setMode('login')}
          >
            {t('signIn')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={`mt-btn${mode === 'register' ? ' active' : ''}`}
            onClick={() => setMode('register')}
          >
            {t('register')}
          </button>
        </div>

        {mode === 'login' ? (
          <LoginForm />
        ) : (
          <RegisterForm pending={pending} onPending={setPending} />
        )}

        {SHOW_SSO && (
          <div className="auth-stones">
            <div className="auth-stones-rule">
              <span>{t('panel.orContinueWith')}</span>
            </div>
            <div className="auth-stones-row">
              <button
                type="button"
                className="auth-stone stone-cyan"
                aria-label="Continue with Discord"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  style={{ color: 'var(--cyan)' }}
                >
                  <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057c.002.022.015.043.032.056a19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03z" />
                </svg>
              </button>
              <GoogleSignInButton onError={() => setGoogleError(true)} />
              <button
                type="button"
                className="auth-stone stone-violet"
                aria-label="Continue with GitHub"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  style={{ color: 'var(--violet)' }}
                >
                  <path d="M12 0C5.374 0 0 5.373 0 12c0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0 1 12 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z" />
                </svg>
              </button>
              <button
                type="button"
                className="auth-stone stone-mint"
                aria-label="Continue with Apple"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  style={{ color: 'var(--mint)' }}
                >
                  <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
                </svg>
              </button>
            </div>

            {googleError && (
              <div className="auth-alert kind-error" role="alert">
                <div className="auth-alert-icon">⚠</div>
                <div className="auth-alert-msg">{t('googleLoginError')}</div>
              </div>
            )}
          </div>
        )}

        <div className="ap-foot">
          <a href="#">{t('footer.privacy')}</a>
          <span className="dot">◆</span>
          <a href="#">{t('footer.terms')}</a>
          <span className="dot">◆</span>
          <a href="#">{t('footer.support')}</a>
        </div>
      </div>

      <div className="auth-side-bottom">
        <div className="sb-left">
          © {new Date().getFullYear()} <a href="#">Aetheria</a>
        </div>
        <div className="sb-right">
          <span>v2.0.1</span>
          <span className="sep">·</span>
          <span>{locale.toUpperCase()}</span>
        </div>
      </div>
    </div>
  );
}
