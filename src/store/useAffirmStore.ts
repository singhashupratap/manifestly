import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { toDayKey } from '@/lib/dates';
import { zustandStorage } from '@/lib/storage';
import { track } from '@/services/analytics';

interface AffirmState {
  /** Day the `today` count belongs to. */
  day: string;
  today: number;
  total: number;
  /** Records one "hold to affirm" and returns today's count. */
  affirm(): number;
}

export const useAffirmStore = create<AffirmState>()(
  persist(
    (set, get) => ({
      day: toDayKey(),
      today: 0,
      total: 0,
      affirm: () => {
        const day = toDayKey();
        const today = (get().day === day ? get().today : 0) + 1;
        set({ day, today, total: get().total + 1 });
        track('affirmation_affirmed', { today });
        return today;
      },
    }),
    { name: 'affirm.v1', version: 1, storage: zustandStorage, partialize: (s) => ({ day: s.day, today: s.today, total: s.total }) },
  ),
);

/** Today's count (0 after midnight even before the next affirm). */
export const selectAffirmedToday = (s: AffirmState) => (s.day === toDayKey() ? s.today : 0);

export const resetAffirmStore = () => useAffirmStore.setState({ day: toDayKey(), today: 0, total: 0 });
