import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { addDays, daysBetween, toDayKey } from '@/lib/dates';
import { zustandStorage } from '@/lib/storage';
import type { RitualProgress, RitualStep } from '@/types';

interface ProgressState {
  streak: { current: number; longest: number; lastActiveDay: string | null };
  ritual: RitualProgress;
  /** Completed ritual steps per day (0–3), used for streak insights and the calendar. */
  history: Record<string, number>;
  stats: { listeningSeconds: number; affirmationsViewed: number; sessionsCompleted: number };
  favorites: string[];

  completeRitualStep(step: RitualStep): { ritualJustCompleted: boolean };
  registerActivity(): void;
  addListeningSeconds(seconds: number): void;
  recordSessionCompleted(): void;
  recordAffirmationViewed(): void;
  toggleFavorite(affirmationId: string): boolean;
}

const emptyRitual = (date: string): RitualProgress => ({ date, affirmation: false, audio: false, gratitude: false });

const initialState = {
  streak: { current: 0, longest: 0, lastActiveDay: null as string | null },
  ritual: emptyRitual(toDayKey()),
  history: {} as Record<string, number>,
  stats: { listeningSeconds: 0, affirmationsViewed: 0, sessionsCompleted: 0 },
  favorites: [] as string[],
};

export const useProgressStore = create<ProgressState>()(
  persist(
    (set, get) => ({
      ...initialState,

      completeRitualStep: (step) => {
        const today = toDayKey();
        const current = get().ritual.date === today ? get().ritual : emptyRitual(today);
        if (current[step]) return { ritualJustCompleted: false };
        const next = { ...current, [step]: true };
        const done = Number(next.affirmation) + Number(next.audio) + Number(next.gratitude);
        set((s) => ({ ritual: next, history: { ...s.history, [today]: done } }));
        get().registerActivity();
        return { ritualJustCompleted: done === 3 };
      },

      registerActivity: () => {
        const today = toDayKey();
        const { streak } = get();
        if (streak.lastActiveDay === today) return;
        const continued = streak.lastActiveDay !== null && daysBetween(streak.lastActiveDay, today) === 1;
        const current = continued ? streak.current + 1 : 1;
        set({ streak: { current, longest: Math.max(streak.longest, current), lastActiveDay: today } });
      },

      addListeningSeconds: (seconds) => {
        if (!Number.isFinite(seconds) || seconds <= 0) return;
        set((s) => ({ stats: { ...s.stats, listeningSeconds: s.stats.listeningSeconds + Math.round(seconds) } }));
      },

      recordSessionCompleted: () => set((s) => ({ stats: { ...s.stats, sessionsCompleted: s.stats.sessionsCompleted + 1 } })),

      recordAffirmationViewed: () =>
        set((s) => ({ stats: { ...s.stats, affirmationsViewed: s.stats.affirmationsViewed + 1 } })),

      toggleFavorite: (id) => {
        const isFav = get().favorites.includes(id);
        set((s) => ({ favorites: isFav ? s.favorites.filter((f) => f !== id) : [id, ...s.favorites] }));
        return !isFav;
      },
    }),
    {
      name: 'progress.v1',
      version: 1,
      storage: zustandStorage,
      partialize: (s) => ({
        streak: s.streak,
        ritual: s.ritual,
        history: s.history,
        stats: s.stats,
        favorites: s.favorites,
      }),
    },
  ),
);

/** Today's ritual, reset automatically when the calendar day changes. */
export const selectTodayRitual = (s: ProgressState): RitualProgress =>
  s.ritual.date === toDayKey() ? s.ritual : emptyRitual(toDayKey());

/** The streak shown to the user: 0 once a full day has been missed. */
export const selectDisplayStreak = (s: ProgressState): number => {
  const last = s.streak.lastActiveDay;
  if (!last) return 0;
  return daysBetween(last, toDayKey()) <= 1 ? s.streak.current : 0;
};

/** Completed-step counts for the last `days` days, oldest first (for insights charts). */
export function lastNDays(history: Record<string, number>, days: number, today = toDayKey()) {
  return Array.from({ length: days }, (_, i) => {
    const day = addDays(today, i - (days - 1));
    return { day, steps: history[day] ?? 0 };
  });
}

export const resetProgressStore = () =>
  useProgressStore.setState({ ...initialState, ritual: emptyRitual(toDayKey()) });
