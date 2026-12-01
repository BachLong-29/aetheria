'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';

import DashboardTopbar from '@/features/dashboard/components/layout/DashboardTopbar';
import { buildEmptyChar, profileToCharacter } from '@/features/dashboard/utils/character.utils';
import { useProfile } from '@/features/profile/hooks/useProfile';

import { AssistantChat } from './AssistantChat';

/** The `/assistant` page: the shared chat under the dashboard topbar. */
export function AssistantPage() {
  const t = useTranslations('assistant');

  const { data: profileData } = useProfile();
  const char = useMemo(
    () => (profileData?.profile ? profileToCharacter(profileData.profile) : buildEmptyChar()),
    [profileData],
  );
  const dateStr = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[var(--bg)]">
      <DashboardTopbar char={char} dateStr={dateStr} />
      <AssistantChat
        heading={
          <>
            <div className="text-[9px] tracking-[0.3em] text-[var(--gold)] [font-family:var(--f-title)]">
              {t('eyebrow').toUpperCase()}
            </div>
            <h1 className="truncate text-[22px] font-bold tracking-[0.03em] text-[var(--text-hi)] [font-family:var(--f-title)]">
              {t('title')}
            </h1>
          </>
        }
      />
    </div>
  );
}
