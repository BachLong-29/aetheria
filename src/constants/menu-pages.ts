/**
 * The pages reached from the profile sheet. The bottom nav reads the same list, so its last tab
 * can wear the icon and name of whichever of them is open.
 */
export const MENU_PAGES = [
  { href: '/profile', icon: '✦', label: 'profile' },
  { href: '/plan-week', icon: '🗓', label: 'planWeek' },
  { href: '/marketplace', icon: '🛍', label: 'marketplace' },
  { href: '/tasks', icon: '📋', label: 'questLog' },
  { href: '/manage/events', icon: '📅', label: 'events' },
  { href: '/assistant', icon: '✨', label: 'assistant' },
  { href: '/projects', icon: '🚀', label: 'projects' },
  { href: '/achievements', icon: '🏆', label: 'achievements' },
  { href: '/finance', icon: '💰', label: 'finance' },
] as const;

export type MenuPage = (typeof MENU_PAGES)[number];

/** The menu page a path belongs to, its sub-pages included. */
export function findMenuPage(pathname: string): MenuPage | undefined {
  return MENU_PAGES.find((p) => pathname === p.href || pathname.startsWith(`${p.href}/`));
}
