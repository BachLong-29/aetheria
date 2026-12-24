import { create } from 'zustand';

interface EditTransactionState {
  /** A transaction something outside the finance pages wants edited, e.g. a notification. */
  id: string | null;
  open: (id: string) => void;
  close: () => void;
}

export const useEditTransactionStore = create<EditTransactionState>((set) => ({
  id: null,
  open: (id) => set({ id }),
  close: () => set({ id: null }),
}));
