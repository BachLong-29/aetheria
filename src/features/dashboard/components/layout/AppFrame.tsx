'use client';

import { usePathname, useRouter } from '@/i18n/navigation';
import { cn } from '@/libs/utils';

import { MobileNav } from './MobileNav';
import { ProfileSheet } from './ProfileSheet';

/**
 * Gives every signed-in page the dashboard's bottom nav on the phone layout (a tablet is a phone). The dashboard renders its
 * own, wired to its panels; anywhere else a tap goes to the dashboard with that panel open.
 */
export function AppFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const ownNav = pathname.startsWith('/dashboard');

  return (
    <>
      {/* `app-frame` centres the page body on a very wide screen, `app-with-nav` shortens the
          full-screen box to leave the bottom nav its room — both in globals.css. */}
      <div className={cn('app-frame contents', !ownNav && 'app-with-nav')}>{children}</div>
      {!ownNav && (
        <MobileNav
          centerTab="schedule"
          mobilePanel="timer"
          onTabChange={(tab) => router.push(`/dashboard?tab=${tab}`)}
          onPanelChange={(panel) => router.push(`/dashboard?panel=${panel}`)}
        />
      )}
      <ProfileSheet />
    </>
  );
}
