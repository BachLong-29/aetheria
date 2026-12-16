'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';

import { CoinIcon } from '@/components/common/CoinIcon';
import { Icon } from '@/components/common/Icon';
import { useTheme } from '@/components/providers/ThemeProvider';
import { findClass, findCompanion, findRank } from '@/constants/hero-data';
import { MENU_PAGES } from '@/constants/menu-pages';
import { useLogout } from '@/features/auth/hooks/useLogout';
import { useAuthStore } from '@/features/auth/stores/auth.store';
import { useChangeLocale } from '@/features/profile/hooks/useChangeLocale';
import { useProfile } from '@/features/profile/hooks/useProfile';
import { useUpdateTheme } from '@/features/profile/hooks/useUpdateTheme';
import { locales, type Locale } from '@/i18n/config';
import { Link, usePathname } from '@/i18n/navigation';
import { cn } from '@/libs/utils';
import { useUIStore } from '@/stores/ui.store';

import { ICONS } from './MobileNav';
import { buildEmptyChar, profileToCharacter } from '../../utils/character.utils';

const CLOSE_MS = 380;

/**
 * The phone's menu: who you are, your balances and every page. Mounted once for the whole app, so
 * the avatar and the bottom nav's last tab open the same sheet from anywhere.
 */
export function ProfileSheet() {
  const open = useUIStore((s) => s.profileSheetOpen);
  const close = useUIStore((s) => s.closeProfileSheet);

  // Mounted first and slid in a frame later; on the way out it stays until the slide ends.
  const [mounted, setMounted] = useState(false);
  const [entered, setEntered] = useState(false);
  if (open && !mounted) setMounted(true);
  useEffect(() => {
    if (open) {
      const frame = requestAnimationFrame(() => requestAnimationFrame(() => setEntered(true)));
      return () => cancelAnimationFrame(frame);
    }
    const timer = setTimeout(() => {
      setMounted(false);
      setEntered(false);
    }, CLOSE_MS);
    return () => clearTimeout(timer);
  }, [open]);

  if (!mounted) return null;
  return <SheetBody visible={open && entered} close={close} />;
}

function SheetBody({ visible, close }: { visible: boolean; close: () => void }) {
  const locale = useLocale() as Locale;
  const tNav = useTranslations('nav');
  const tDash = useTranslations('dashboard');
  const tCommon = useTranslations('common');
  const tShare = useTranslations('share');
  const pathname = usePathname();
  const logout = useLogout();
  const changeLocale = useChangeLocale();
  const { resolvedTheme, setTheme } = useTheme();
  const updateTheme = useUpdateTheme();
  const openShareAgenda = useUIStore((s) => s.openShareAgenda);

  const { data: profileData } = useProfile();
  const profile = profileData?.profile;
  const char = profile ? profileToCharacter(profile) : buildEmptyChar();
  const avatar = useAuthStore((s) => s.user?.avatar);
  const companion = profile ? findCompanion(profile.companionId) : null;
  const heroClass = profile ? findClass(profile.classId) : null;
  const rank = findRank(char.level);
  const displayName = profile?.heroName || char.name;

  const onHome = pathname.startsWith('/dashboard');
  // The dashboard's schedule bar already carries share.
  const showShare = !onHome;
  const dateStr = new Date().toLocaleDateString(locale, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  // Flips what is on screen now — a 'system' preference becomes an explicit choice.
  const handleToggleTheme = () => {
    const next = resolvedTheme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    updateTheme.mutate(next);
  };

  const handleToggleLocale = () => {
    const nextIndex = (locales.indexOf(locale) + 1) % locales.length;
    changeLocale(locales[nextIndex] ?? locales[0]);
  };

  return (
    <>
      <div
        className={cn(
          'fixed inset-0 z-40 bg-black/60 min-[1025px]:hidden',
          'transition-opacity duration-300',
          visible ? 'opacity-100' : 'opacity-0',
        )}
        onClick={close}
      />

      <div
        className={cn(
          'fixed bottom-0 left-0 right-0 z-50 min-[1025px]:hidden',
          'bg-[var(--panel)] rounded-t-[24px] overflow-hidden',
          'border-t border-[oklch(0.74_0.17_85_/_0.2)]',
          'shadow-[0_-8px_40px_oklch(0_0_0_/_0.5)]',
          'transition-transform duration-[380ms] ease-[cubic-bezier(0.32,0.72,0,1)]',
          visible ? 'translate-y-0' : 'translate-y-full',
        )}
      >
        {/* Drag handle */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-[3px] rounded-full bg-[var(--border)]" />
        </div>

        {/* User profile section */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-[var(--border)]">
          <div className="relative w-[52px] h-[52px] shrink-0 rounded-full bg-[linear-gradient(135deg,var(--gold),var(--violet),var(--gold))] p-0.5 shadow-[0_0_16px_var(--gold-glow)]">
            <div className="w-full h-full rounded-full bg-[var(--panel2)] flex items-center justify-center text-[24px] overflow-hidden">
              {avatar ? (
                <Image
                  src={avatar}
                  alt="Avatar"
                  fill
                  sizes="48px"
                  className="object-cover rounded-full"
                />
              ) : (
                (companion?.glyph ?? '🧝‍♀️')
              )}
            </div>
            <div className="absolute -bottom-[1px] -right-[1px] w-5 h-5 bg-[linear-gradient(135deg,var(--gold-fill),#b45309)] rounded-[5px] flex items-center justify-center font-[var(--font-title)] text-[10px] font-black text-[var(--on-gold-fill)] border border-[var(--panel)] shadow-[0_0_8px_var(--gold-glow)]">
              {rank.name[0]?.toUpperCase() ?? char.rank}
            </div>
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-[var(--font-title)] text-[16px] font-bold text-[var(--text-hi)] tracking-[0.04em] truncate">
              {displayName}
            </div>
            {profile?.title && (
              <div className="text-[10px] text-[var(--violet)] tracking-[0.06em] truncate mt-[1px]">
                ◆ {profile.title} ◆
              </div>
            )}
            <div className="flex items-center gap-1 text-[9px] text-[var(--text-mid)] tracking-[0.06em] mt-[3px]">
              <span>
                {heroClass?.glyph} {heroClass?.name ?? char.class}
              </span>
              <span className="opacity-40">·</span>
              <span>{rank.name}</span>
              <span className="opacity-40">·</span>
              <span>Lv.{char.level}</span>
            </div>
          </div>
        </div>

        {/* Date, then diamonds / gold / streak as one stat strip. The topbar bar that shows
                the balances is hidden on phones. */}
        <div className="flex flex-col gap-1.5 px-5 py-2.5 border-b border-[var(--border)]">
          <span className={dateLabel}>{dateStr}</span>
          <div className="grid grid-cols-3 divide-x divide-[var(--border)] rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--panel2)]">
            <StatCell
              label={tDash('currencyDiamond')}
              icon={<Icon icon="diamond" className={cn(currencyIcon, 'text-[var(--cyan)]')} />}
              value={char.gems.toLocaleString()}
              color="text-[var(--cyan)]"
            />
            <StatCell
              label={tDash('currencyGold')}
              icon={<CoinIcon className={currencyIcon} />}
              value={char.coins.toLocaleString()}
              color="text-[var(--gold)]"
            />
            <StatCell
              label={tDash('streakLabel')}
              icon={
                <span className="text-[18px] leading-[20px]" aria-hidden>
                  🔥
                </span>
              }
              value={char.streak}
              color="text-[var(--gold)]"
            />
          </div>
        </div>

        {/* Nav links */}
        <div className="px-4 pt-3 pb-2 flex flex-col gap-0.5">
          {!onHome && (
            <Link href="/dashboard" className={sheetItem} onClick={close}>
              <span className={cn(sheetItemIcon, 'flex justify-center [&>svg]:h-4 [&>svg]:w-4')}>
                {ICONS.home}
              </span>
              <span>{tDash('tabs.home')}</span>
            </Link>
          )}
          {showShare && (
            <button
              type="button"
              className={cn(sheetItem, 'text-left')}
              onClick={() => {
                close();
                openShareAgenda();
              }}
            >
              <span className={sheetItemIcon}>⇪</span>
              <span>{tShare('title')}</span>
            </button>
          )}
          {MENU_PAGES.map((page) => (
            <Link key={page.href} href={page.href} className={sheetItem} onClick={close}>
              <span className={sheetItemIcon}>
                <Icon icon={page.icon} />
              </span>
              <span>
                {page.label === 'profile'
                  ? `${tCommon('edit')} ${tNav('profile')}`
                  : page.label === 'questLog'
                    ? tDash('questLog')
                    : tNav(page.label)}
              </span>
            </Link>
          ))}
        </div>

        <div className="h-px bg-[var(--border)] mx-4 my-1" />

        {/* Secondary actions */}
        <div className="px-4 pb-3 pt-2 grid grid-cols-3 gap-2">
          <button
            type="button"
            className={sheetSecondaryBtn}
            onClick={() => {
              handleToggleLocale();
              close();
            }}
          >
            <Icon icon="🌐" />
            <span>{locale.toUpperCase()}</span>
          </button>
          {/* Stays open on purpose: the sheet repaints in the new theme,
                  which is the confirmation. */}
          <button
            type="button"
            className={sheetSecondaryBtn}
            onClick={handleToggleTheme}
            aria-label={tCommon('toggleTheme')}
          >
            <span className="text-[var(--gold)]">{resolvedTheme === 'dark' ? '☾' : '☀'}</span>
            <span>{tCommon(resolvedTheme === 'dark' ? 'themeDark' : 'themeLight')}</span>
          </button>
          <button
            type="button"
            className={cn(
              sheetSecondaryBtn,
              'text-[var(--rose)] border-[oklch(0.74_0.18_5_/_0.3)] hover:bg-[oklch(0.74_0.18_5_/_0.08)]',
            )}
            onClick={() => {
              logout();
              close();
            }}
          >
            <span>⏻</span>
            <span>Logout</span>
          </button>
        </div>

        <div className="pb-6" />
      </div>
    </>
  );
}

const currencyIcon = 'w-[20px] h-[20px] shrink-0';
const dateLabel = 'text-[11px] text-[var(--text-mid)] tracking-[0.08em] font-[var(--font-title)]';
const statValue = 'text-[15px] font-bold font-[var(--font-title)] leading-none truncate max-w-full';
const sheetItem =
  'flex items-center gap-3 w-full px-3 py-[11px] rounded-[var(--r-sm)] text-[13px] font-semibold text-[var(--text-hi)] font-[var(--font-title)] tracking-[0.03em] cursor-pointer transition-colors duration-150 hover:bg-[var(--panel2)] no-underline';
const sheetItemIcon = 'w-[22px] text-center text-[16px] leading-none shrink-0';
const sheetSecondaryBtn =
  'flex items-center justify-center gap-2 py-[10px] px-3 rounded-[var(--r-sm)] border border-[var(--border)] text-[12px] font-bold font-[var(--font-title)] tracking-[0.06em] text-[var(--text-mid)] cursor-pointer transition-colors duration-150 hover:bg-[var(--panel2)] hover:text-[var(--text-hi)]';

/** One cell of the profile sheet's stat strip: icon and value on a line; the label is for assistive tech and the hover title. */
function StatCell({
  label,
  icon,
  value,
  color,
}: {
  label: string;
  icon: React.ReactNode;
  value: string | number;
  color: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      title={label}
      className="flex min-w-0 items-center justify-center gap-1.5 px-2 py-2.5"
    >
      {icon}
      <span className={cn(statValue, color)}>{value}</span>
    </div>
  );
}
