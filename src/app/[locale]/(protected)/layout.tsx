import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { verifyAccessToken } from '@/libs/jwt';
import { TOKEN_KEYS } from '@/constants/auth';
import { defaultLocale } from '@/i18n/config';
import { LanguageSync } from '@/components/providers/LanguageSync';
import { ThemeSync } from '@/components/providers/ThemeSync';
import { ToastContainer } from '@/components/common/ToastContainer';
import { FocusSession } from '@/features/focus/components/FocusSession';
import { DayCompleteModal } from '@/features/day-complete/components/DayCompleteModal';
import { AppFrame } from '@/features/dashboard/components/layout/AppFrame';
import { EditTransactionHost } from '@/features/finance/components/EditTransactionHost';
import { QuickAddTransaction } from '@/features/finance/components/QuickAddTransaction';
import { LivingMode } from '@/features/living/components/LivingMode';
import { QuickCreateFab } from '@/components/common/QuickCreateFab';
import { QuickAddHabit, QuickAddQuest } from '@/features/dashboard/components/QuickCreateModals';
import { AssistantSheet } from '@/features/assistant/components/AssistantSheet';
import { QuickNotes } from '@/features/notes/components/QuickNotes';
import { GlobalSearch } from '@/features/search/components/GlobalSearch';
import { ShareAgendaModal } from '@/features/share/components/ShareAgendaModal';
import { QuickAddTask } from '@/features/tasks/components/shared/QuickAddTask';

async function getSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(TOKEN_KEYS.ACCESS)?.value;
  if (!token) return null;

  try {
    return verifyAccessToken(token);
  } catch {
    return null;
  }
}

export default async function ProtectedLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const session = await getSession();

  if (!session) {
    redirect(locale === defaultLocale ? '/login' : `/${locale}/login`);
  }

  return (
    <>
      <ThemeSync />
      <LanguageSync />
      <AppFrame>{children}</AppFrame>
      <GlobalSearch />
      <ShareAgendaModal />
      <QuickAddTask />
      <QuickAddQuest />
      <QuickAddHabit />
      <QuickAddTransaction />
      <EditTransactionHost />
      <QuickNotes />
      <AssistantSheet />
      <QuickCreateFab />
      <LivingMode />
      <FocusSession />
      <DayCompleteModal />
      <ToastContainer />
    </>
  );
}
