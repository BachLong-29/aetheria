import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { UITaskSource } from '@/features/tasks/data/mock';

export const FOCUS_TOTAL_SECONDS = 25 * 60;

/** What a focus session is about, copied from the card that opened it. */
export interface FocusItem {
  /** The card's id: the session belongs to this entry. */
  id: string;
  sourceId?: string;
  source: UITaskSource;
  title: string;
  icon?: string;
  color?: string;
  /** A task's own status (todo, in_progress…), shown as a chip. */
  taskStatus?: string;
  note?: string;
  /** YYYY-MM-DD the card stands for. */
  date: string;
  startTime?: string;
  endTime?: string;
  minutes: number;
  isMultiDay: boolean;
  done: boolean;
}

interface FocusState {
  /** The entry the screen shows; kept while its timer runs, even with the screen closed. */
  item: FocusItem | null;
  open: boolean;
  /** The entry the timer is counting for, which may differ from the one being looked at. */
  timerItem: FocusItem | null;
  remainingSeconds: number;
  /** Epoch ms the running session ends at; null while paused. */
  endsAt: number | null;
  show: (item: FocusItem) => void;
  reopen: () => void;
  close: () => void;
  setDone: (done: boolean) => void;
  start: () => void;
  pause: () => void;
  reset: () => void;
  /** Forgets the entry and its timer: it belongs to the account that is signing out. */
  clear: () => void;
}

const IDLE = { timerItem: null, remainingSeconds: FOCUS_TOTAL_SECONDS, endsAt: null };

/**
 * The same timer as the mobile app's: stored as an end time, not a counter, so it stays right
 * while the screen is closed or the tab sleeps — nothing has to keep ticking for it.
 */
export const useFocusStore = create<FocusState>()(
  persist(
    (set, get) => ({
      item: null,
      open: false,
      ...IDLE,

      show: (item) => set({ item, open: true }),
      reopen: () => set((s) => ({ open: true, item: s.timerItem ?? s.item })),
      close: () => set({ open: false }),
      setDone: (done) =>
        set((s) => {
          if (!s.item) return {};
          const item = { ...s.item, done };
          return { item, timerItem: s.timerItem?.id === item.id ? item : s.timerItem };
        }),

      start: () => {
        const { item, timerItem, remainingSeconds, endsAt } = get();
        if (!item) return;
        // Another entry's session is under way: this one takes the timer over.
        const mine = timerItem?.id === item.id;
        if (mine && endsAt !== null) return;
        const seconds = mine && remainingSeconds > 0 ? remainingSeconds : FOCUS_TOTAL_SECONDS;
        set({ timerItem: item, remainingSeconds: seconds, endsAt: Date.now() + seconds * 1000 });
      },

      pause: () => {
        const { endsAt } = get();
        if (endsAt === null) return;
        set({
          remainingSeconds: Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)),
          endsAt: null,
        });
      },

      reset: () => set(IDLE),
      clear: () => set({ item: null, open: false, ...IDLE }),
    }),
    {
      name: 'aetheria-focus',
      partialize: ({ item, timerItem, remainingSeconds, endsAt }) => ({
        item,
        timerItem,
        remainingSeconds,
        endsAt,
      }),
    },
  ),
);
