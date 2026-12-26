'use client';

import { useLocale, useTranslations } from 'next-intl';
import Image from 'next/image';

import { useEffect, useState, useSyncExternalStore } from 'react';

import { CoinIcon } from '@/components/common/CoinIcon';
import { Icon } from '@/components/common/Icon';
import { findCompanion } from '@/constants/hero-data';
import { useAuthStore } from '@/features/auth/stores/auth.store';
import { EventMarquee } from '@/features/events/components/EventMarquee';
import { useProfile } from '@/features/profile/hooks/useProfile';
import { useMinuteClock } from '@/hooks/useMinuteClock';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { cn } from '@/libs/utils';
import { useUIStore } from '@/stores/ui.store';
import type { Character } from '../../types';
import { NotificationBell } from '../notifications/NotificationBell';

interface DashboardTopbarProps {
  char: Character;
  dateStr: string;
}

const subscribeNever = () => () => {};

const DashboardTopbar = (props: DashboardTopbarProps) => {
  const { char } = props;

  const locale = useLocale();
  const tNav = useTranslations('nav');
  const tDash = useTranslations('dashboard');
  const tShare = useTranslations('share');
  const router = useRouter();
  const pathname = usePathname();
  const openSearch = useUIStore((s) => s.openSearch);
  const openProfileSheet = useUIStore((s) => s.openProfileSheet);
  const openShareAgenda = useUIStore((s) => s.openShareAgenda);

  // The dashboard's own schedule bar already carries share, right beside the
  // agenda it shares. Elsewhere there is no other way to reach it, so the
  // topbar keeps it — one button, never two on the same screen.
  const showShare = !pathname.startsWith('/dashboard');

  const { data: profileData } = useProfile();
  const profile = profileData?.profile;
  const avatar = useAuthStore((s) => s.user?.avatar);
  const companion = profile ? findCompanion(profile.companionId) : null;

  const displayName = profile?.heroName || char.name;
  const firstName = displayName.split(' ')[0] ?? displayName;

  // The date and greeting depend on the reader's clock, which the server does not have: they
  // appear once mounted instead of hydrating with the server's hour.
  const now = useMinuteClock();
  const mounted = useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );
  // The entrance waits for the header's real content (name, avatar, counters): playing it over
  // placeholders would show the empty shell first and fill it in unannounced. A request that
  // never lands gives way after two seconds, so the header cannot stay hidden.
  const [gaveUp, setGaveUp] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setGaveUp(true), 2000);
    return () => clearTimeout(timer);
  }, []);
  const ready = mounted && (!!profile || gaveUp);
  const enter = (cls: string) => (ready ? cls : 'opacity-0');
  const shortDate = now.toLocaleDateString(locale, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  const hour = now.getHours();
  const dayPart = hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';
  // The counters are the Home screen's; elsewhere the height goes to the page.
  const onHome = pathname.startsWith('/dashboard');

  const handleUserTriggerClick = () => {
    router.push('/dashboard');
  };

  return (
    <>
      {/* ── Phone layout: the app's header — who, when, search, bell ──── */}
      <div className={cn(mobileHeader, 'enter-stage', enter('enter-zoom'))} data-app-header>
        <div className="flex items-center gap-3">
          <button
            type="button"
            className={cn(avatarRing, enter('enter-pop'))}
            onClick={openProfileSheet}
            aria-label={displayName}
          >
            <span className={avatarInner}>
              {avatar ? (
                <Image src={avatar} alt="" fill sizes="46px" className="object-cover" />
              ) : (
                (companion?.glyph ?? '🧝‍♀️')
              )}
            </span>
          </button>

          <div className={cn(enter('enter-tilt enter-i-1'), 'min-w-0 flex-1')}>
            <div className={headerDate}>{mounted ? shortDate : '\u00a0'}</div>
            <div className={headerGreeting}>
              {mounted
                ? tDash.rich(`greeting.${dayPart}`, {
                    name: firstName,
                    hero: (chunks) => (
                      <span className="[font-family:var(--font-bento),var(--f-title)]">
                        {chunks}
                      </span>
                    ),
                  })
                : '\u00a0'}
            </div>
          </div>

          <button
            type="button"
            className={cn(roundBtn, enter('enter-pop enter-i-2'))}
            onClick={openSearch}
            aria-label="Search"
          >
            <span className="text-[20px] leading-none text-[var(--gold)]">⌕</span>
          </button>
          <NotificationBell className={cn(roundBtn, enter('enter-pop enter-i-3'))} />
        </div>

        {onHome && (
          <div className="flex flex-wrap gap-2">
            <span className={cn(statPill, enter('enter-tilt enter-i-2'), 'text-[var(--gold)]')}>
              {tDash('streakDays', { count: char.streak })}
            </span>
            <span className={cn(statPill, enter('enter-tilt enter-i-3'), 'text-[var(--gold)]')}>
              ◉ {char.coins}
            </span>
            <span className={cn(statPill, enter('enter-tilt enter-i-4'), 'text-[var(--violet)]')}>
              ◆ {char.gems}
            </span>
            <span className={cn(statPill, enter('enter-tilt enter-i-5'), 'text-[var(--cyan)]')}>
              🛡 {profile?.streakShields ?? 0}
            </span>
          </div>
        )}
      </div>

      <div className={topBar} data-app-header>
        {/* ── User identity trigger — desktop, returns to dashboard ────────── */}
        <div className="hidden wide:block">
          <button
            type="button"
            className={cn(userTrigger, 'hidden wide:flex')}
            onClick={handleUserTriggerClick}
          >
            <span className={avatarBadge}>
              {avatar ? (
                <Image src={avatar} alt="Avatar" fill sizes="28px" className="object-cover" />
              ) : (
                (companion?.glyph ?? '🧝‍♀️')
              )}
            </span>
          </button>
        </div>

        {/* ── ◆ separator ─────────────────────────────────────────────────── */}
        <span className="text-[var(--gold)] text-[8px] opacity-50">◆</span>

        {/* ── Gems + Coins (single unified bar) ──────────────────────────── */}
        <div className={currencyBar}>
          <span className="flex items-center gap-1">
            <Icon icon="diamond" className={cn(currencyIcon, 'text-[var(--cyan)]')} />
            <span className="text-[var(--cyan)]">{char.gems.toLocaleString()}</span>
          </span>
          <span className="w-px h-3 bg-[var(--border)] opacity-60" />
          <span className="flex items-center gap-1">
            <CoinIcon className={currencyIcon} />
            <span className="text-[var(--gold)]">{char.coins.toLocaleString()}</span>
          </span>
        </div>

        {/* ── Desktop: centered search bar ───────────────────────────────── */}
        <div className="hidden wide:flex flex-1 justify-center px-4">
          <button
            type="button"
            onClick={openSearch}
            className={cn(searchTrigger, 'w-full max-w-[480px] justify-between')}
            aria-label="Search"
          >
            <span className="flex items-center gap-2">
              <span className="text-[13px] leading-none text-[var(--gold)]">⌕</span>
              <span className="text-[var(--text-lo)]">{tNav('search')}…</span>
            </span>
            <span className="font-[var(--f-mono)] text-[9px] tracking-[0.1em] text-[var(--text-md)] bg-[var(--bg-3)] border border-b-2 border-[var(--border)] rounded-[3px] px-1.5 py-0.5">
              ⌘K
            </span>
          </button>
        </div>

        {/* ── Desktop nav: Streak | Bell | Logout ──────────────── */}
        <div className="hidden wide:flex items-center gap-2">
          <div className={streakPill}>{tDash('streakDays', { count: char.streak })}</div>
          <Link
            href="/plan-week"
            className={tabletMenuBtn}
            aria-label={tNav('planWeek')}
            title={tNav('planWeek')}
          >
            <span className="text-[15px] leading-none text-[var(--gold)]">🗓</span>
          </Link>
          {/* Creating lives in the floating button now, at every width. A menu
              opened from here hung off the right edge of the window and got
              clipped. */}
          {showShare && (
            <button
              type="button"
              className={tabletMenuBtn}
              onClick={openShareAgenda}
              aria-label={tShare('title')}
            >
              <span className="text-[15px] leading-none text-[var(--gold)]">⇪</span>
            </button>
          )}
          <NotificationBell />
        </div>
      </div>

      {/* Today at a glance — rides along with the topbar on every page. */}
      <EventMarquee />
    </>
  );
};

export default DashboardTopbar;

// ── Top bar ───────────────────────────────────────────────────────────────────

const topBar =
  'hidden wide:flex items-center gap-3 px-5 py-2.5 bg-[var(--panel)] border-b border-[var(--border)] shrink-0 z-10';

// ── Header on the phone layout — the app's `HomeHeader` ──────────────────────────────

const mobileHeader = 'flex wide:hidden flex-col gap-2.5 px-4 pt-2 pb-2 shrink-0 z-10';
const avatarRing =
  'w-[46px] h-[46px] shrink-0 cursor-pointer rounded-full p-0.5 bg-[linear-gradient(135deg,var(--gold),var(--violet),var(--cyan))] shadow-[0_0_14px_var(--gold-glow)]';
const avatarInner =
  'relative flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-[var(--bg-2)] text-[20px]';
const headerDate =
  'truncate text-[10px] uppercase tracking-[0.3em] text-[var(--gold)] [font-family:var(--f-title)]';
const headerGreeting =
  'truncate text-[17px] font-bold tracking-[0.03em] text-[var(--text-hi)] [font-family:var(--f-title)]';
const roundBtn =
  'relative flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg-2)] transition-colors hover:border-[var(--border-hi)]';
const statPill =
  'flex h-[30px] items-center gap-1 rounded-full border border-current/45 bg-[var(--bg-2)] px-[11px] text-[11px] font-bold tracking-[0.04em] [font-family:var(--f-title)]';

// ── Currency ──────────────────────────────────────────────────────────────────

const currencyBar =
  'flex items-center gap-2 bg-[var(--panel2)] border border-[var(--border)] rounded-[20px] px-3 py-[5px] text-[11px] font-bold font-[var(--font-title)] cursor-default shrink-0';

// ── Misc pills / labels ───────────────────────────────────────────────────────

const streakPill =
  'flex items-center gap-[5px] bg-[oklch(0.74_0.17_85_/_0.1)] border border-[oklch(0.74_0.17_85_/_0.3)] rounded-[20px] px-[10px] py-1 text-[11px] font-bold text-[var(--gold)] font-[var(--font-title)] tracking-[0.05em]';

const searchTrigger =
  'flex items-center gap-2 bg-[var(--panel2)] border border-[var(--border)] rounded-[20px] pl-[10px] pr-[6px] py-[5px] text-[11px] font-[var(--font-title)] tracking-[0.04em] transition-colors duration-200 cursor-pointer hover:border-[oklch(0.74_0.17_85_/_0.35)]';

// ── User trigger ──────────────────────────────────────────────────────────────

const userTrigger =
  'flex items-center gap-2 rounded-[var(--r-sm)] px-2 py-1 transition-colors duration-200 cursor-pointer hover:bg-[oklch(0.74_0.17_85_/_0.06)] focus:outline-none';
const avatarBadge =
  'relative w-7 h-7 rounded-[40%] bg-[var(--panel2)] border border-[oklch(0.74_0.17_85_/_0.3)] flex items-center justify-center text-[16px] shrink-0 overflow-hidden';

const currencyIcon = 'w-[20px] h-[20px] shrink-0';

const tabletMenuBtn =
  'w-8 h-8 flex items-center justify-center rounded-[var(--r-sm)] border border-[var(--border)] text-[var(--text-mid)] hover:text-[var(--text-hi)] hover:bg-[var(--panel2)] transition-colors shrink-0 cursor-pointer';
