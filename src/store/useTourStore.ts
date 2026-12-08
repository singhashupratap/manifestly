import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { zustandStorage } from '@/lib/storage';

/** First-time-use tours ("what does this button do?"), one per screen. */
export type TourId = 'home' | 'audio' | 'vision' | 'profile';

interface TourState {
  /** Tours the user finished or skipped. */
  seen: Partial<Record<TourId, true>>;
  markSeen(id: TourId): void;
  /** Profile → "Replay app tour". */
  resetTours(): void;
}

export const useTourStore = create<TourState>()(
  persist(
    (set) => ({
      seen: {},
      markSeen: (id) => set((s) => ({ seen: { ...s.seen, [id]: true } })),
      resetTours: () => set({ seen: {} }),
    }),
    { name: 'tours.v1', version: 1, storage: zustandStorage },
  ),
);

export const resetTourStore = () => useTourStore.setState({ seen: {} });
