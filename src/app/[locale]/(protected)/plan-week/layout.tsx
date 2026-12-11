'use client';

import { useEffect, useRef, useState } from 'react';

import DashboardTopbar from '@/features/dashboard/components/layout/DashboardTopbar';
import { buildEmptyChar, profileToCharacter } from '@/features/dashboard/utils/character.utils';
import type { Character } from '@/features/dashboard/types';
import { useProfile } from '@/features/profile/hooks/useProfile';

export default function PlanWeekLayout({ children }: { children: React.ReactNode }) {
  const { data: profileData } = useProfile();
  const charInitialized = useRef(false);
  const [char, setChar] = useState<Character>(() => buildEmptyChar());
  useEffect(() => {
    const profile = profileData?.profile;
    if (!profile || charInitialized.current) return;
    setChar(profileToCharacter(profile));
    charInitialized.current = true;
  }, [profileData]);

  const dateStr = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[var(--bg)]">
      <DashboardTopbar char={char} dateStr={dateStr} />
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
    </div>
  );
}
