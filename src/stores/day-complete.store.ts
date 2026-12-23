import { create } from 'zustand';

import type { DayCompleted } from '@/types/progress';

interface DayCompleteState {
  /** The finished day waiting to be congratulated; null once closed. */
  day: DayCompleted | null;
  announce: (day: DayCompleted) => void;
  dismiss: () => void;
}

export const useDayCompleteStore = create<DayCompleteState>((set) => ({
  day: null,
  announce: (day) => set({ day }),
  dismiss: () => set({ day: null }),
}));
