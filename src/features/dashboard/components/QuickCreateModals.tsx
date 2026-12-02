'use client';

import { useUIStore } from '@/stores/ui.store';

import { AddHabitModal } from './habits/AddHabitModal';
import { AddQuestModal } from './schedule/AddQuestModal';

/**
 * The quest and habit create dialogs, opened from the ＋ menu on any page. Both save through their
 * own mutations, which refresh every view that reads quests, habits and the calendar, so nothing
 * is handed back here.
 */
export function QuickAddQuest() {
  const open = useUIStore((s) => s.quickAddQuestOpen);
  const close = useUIStore((s) => s.closeQuickAddQuest);
  if (!open) return null;
  return <AddQuestModal onAdd={close} onClose={close} />;
}

export function QuickAddHabit() {
  const open = useUIStore((s) => s.quickAddHabitOpen);
  const close = useUIStore((s) => s.closeQuickAddHabit);
  if (!open) return null;
  return <AddHabitModal onClose={close} onSaved={close} />;
}
