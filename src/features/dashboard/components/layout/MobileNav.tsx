import { memo, useEffect, useState, type ReactNode } from 'react';

import { motion, useReducedMotion } from 'framer-motion';
import { useTranslations } from 'next-intl';

import { Icon } from '@/components/common/Icon';
import { findMenuPage } from '@/constants/menu-pages';
import { usePathname } from '@/i18n/navigation';
import { cn } from '@/libs/utils';
import { useUIStore } from '@/stores/ui.store';

import type { CenterTab } from '../../types';

type MobilePanel = 'center' | 'character' | 'timer';

interface Props {
  centerTab: CenterTab;
  mobilePanel: MobilePanel;
  onTabChange: (tab: CenterTab) => void;
  onPanelChange: (panel: MobilePanel) => void;
}

/**
 * Where the tile last rested. The dashboard and every other page each mount their own nav, so
 * crossing between them replaces the bar; without this the new bar would start on its final tab
 * and the tile would pop there instead of sliding from the tab the user left.
 */
let lastActiveIndex: number | null = null;

export const MobileNav = memo(function MobileNav({
  centerTab,
  mobilePanel,
  onTabChange,
  onPanelChange,
}: Props) {
  const t = useTranslations('dashboard');
  const tNav = useTranslations('nav');
  const reduceMotion = useReducedMotion();
  const openProfileSheet = useUIStore((s) => s.openProfileSheet);
  // On a page reached from the profile sheet, the last tab names that page instead of "More".
  const page = findMenuPage(usePathname());

  const items = [
    {
      id: 'schedule',
      icon: ICONS.home,
      label: t('tabs.home'),
      isActive: mobilePanel === 'center' && centerTab === 'schedule',
      onClick: () => onTabChange('schedule'),
    },
    {
      id: 'habits',
      icon: ICONS.habits,
      label: t('tabs.habits'),
      isActive: mobilePanel === 'center' && centerTab === 'habits',
      onClick: () => onTabChange('habits'),
    },
    {
      id: 'stats',
      icon: ICONS.stats,
      label: t('tabs.stats'),
      isActive: mobilePanel === 'center' && centerTab === 'stats',
      onClick: () => onTabChange('stats'),
    },
    {
      id: 'character',
      icon: ICONS.hero,
      label: t('tabs.hero'),
      isActive: mobilePanel === 'character',
      onClick: () => onPanelChange('character'),
    },
    {
      // Opens the menu sheet; lit while one of the menu's pages is open.
      id: 'more',
      icon: page ? (
        // No mapped colour: 💰 is drawn from a gold coin asset, which vanishes on the gold tile;
        // without it the glyph takes the tab's own colour like the other icons.
        <Icon icon={page.icon} useMappedColor={false} className="text-[20px] leading-none" />
      ) : (
        ICONS.more
      ),
      // The quest log is named in the dashboard's messages, the rest in the nav's.
      label: page ? (page.label === 'questLog' ? t('questLog') : tNav(page.label)) : t('tabs.more'),
      isActive: mobilePanel === 'timer',
      onClick: openProfileSheet,
    },
  ];

  const activeIndex = items.findIndex((item) => item.isActive);
  const [startIndex] = useState(lastActiveIndex);
  useEffect(() => {
    if (activeIndex >= 0) lastActiveIndex = activeIndex;
  }, [activeIndex]);

  return (
    <nav aria-label="Main navigation" className={nav}>
      {/* As wide as one column, so a shift of 100% is exactly one item. */}
      {activeIndex >= 0 && (
        <motion.span
          aria-hidden
          className={track}
          initial={
            startIndex !== null && startIndex !== activeIndex
              ? { x: `${startIndex * 100}%` }
              : false
          }
          animate={{ x: `${activeIndex * 100}%` }}
          transition={reduceMotion ? { duration: 0 } : slide}
        >
          {/* Re-keyed so the hop replays on every move — and when the last tab changes page. */}
          <motion.span
            key={items[activeIndex]?.label}
            className={tile}
            animate={reduceMotion ? undefined : hop}
            transition={hopTiming}
          />
        </motion.span>
      )}

      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          aria-current={item.isActive ? 'page' : undefined}
          onClick={item.onClick}
          className={cn(navBtn, item.isActive && navBtnActive)}
        >
          <span className={cn(iconBox, item.isActive && iconBoxActive)}>
            {/* The icon hops with its tile; keyed like it, so both replay together. */}
            <motion.span
              key={item.isActive ? item.label : 'idle'}
              className="flex"
              animate={item.isActive && !reduceMotion ? hop : undefined}
              transition={hopTiming}
            >
              {item.icon}
            </motion.span>
          </span>
          <span className="max-w-full truncate leading-none">{item.label}</span>
        </button>
      ))}
    </nav>
  );
});

function lineIcon(children: ReactNode) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-[22px] w-[22px]"
    >
      {children}
    </svg>
  );
}

/** Shared with the menu sheet, so "Home" looks the same in both places. */
export const ICONS = {
  home: lineIcon(
    <>
      <path d="M10 4l1.8 5.2L17 11l-5.2 1.8L10 18l-1.8-5.2L3 11l5.2-1.8z" />
      <path d="M18 3v4M16 5h4M18 16v4M16 18h4" />
    </>,
  ),
  habits: lineIcon(
    <>
      <path d="M20 12a8 8 0 1 1-4-6.9" />
      <path d="M8.5 11.5l3 3L20 6" />
    </>,
  ),
  stats: lineIcon(<path d="M4 20h16M7 16v-5M12 16V5M17 16v-8" />),
  hero: lineIcon(
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
    </>,
  ),
  more: lineIcon(<path d="M4 6h16M4 12h16M4 18h16" />),
};

const slide = { type: 'spring', stiffness: 420, damping: 30 } as const;
const hop = { y: [0, -16, 0], scale: [1, 0.88, 1.06, 1], rotate: [0, -8, 0] };
const hopTiming = { duration: 0.42, ease: 'easeOut' } as const;

// The bar's outline is drawn twice, slightly askew, to read as hand-drawn.
const nav =
  'enter-nav wide:hidden fixed left-2 right-2 bottom-[calc(8px+env(safe-area-inset-bottom))] z-20 grid h-[58px] grid-cols-5 ' +
  'rounded-[22px_18px_24px_16px] border-2 border-[var(--text-lo)] bg-[var(--panel)] ' +
  "after:pointer-events-none after:absolute after:-inset-[3px] after:rotate-[0.35deg] after:rounded-[18px_26px_16px_24px] after:border after:border-[var(--text-lo)] after:opacity-70 after:content-['']";

const track = 'pointer-events-none absolute left-0 top-0 z-[1] flex w-1/5 justify-center';
const tile =
  '-mt-[19px] block -rotate-6 h-[48px] w-[48px] rounded-[16px] border-2 border-[var(--gold-fill-deep)] bg-[var(--gold-fill)] shadow-[2px_3px_0_var(--gold-fill-deep)]';

const navBtn =
  'relative z-10 flex min-w-0 flex-col items-center justify-end gap-1 pb-2 px-1 text-[var(--text-mid)] cursor-pointer select-none text-[9px] font-bold font-[var(--font-title)] tracking-[0.04em]';
const navBtnActive = 'text-[var(--gold)]';

// The active icon rides up into the tile and takes the on-gold colour.
const iconBox =
  'flex h-[22px] items-center justify-center transition-[translate,color] duration-300';
const iconBoxActive = '-translate-y-[16px] text-[var(--on-gold-fill)]';
