import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { addDays, daysBetween, toDayKey } from '@/lib/dates';
import { zustandStorage } from '@/lib/storage';
import type { RitualProgress, RitualStep } from '@/types';
import { track } from '@/services/analytics';

/** Streak lengths that get a celebration. */
export const STREAK_MILESTONES = [3, 7, 14, 21, 30, 50, 100, 200, 365] as const;
/** One missed day is forgiven per this many days ("rest day"). */
export const REST_DAY_EVERY = 7;

interface Streak {
  current: number;
  longest: number;
  lastActiveDay: string | null;
  /** The last missed day that a rest day covered. */
  lastRestDay?: string | null;
}

interface ProgressState {
  streak: Streak;
  /** Set when a rest day just saved the streak or a milestone was reached; Home shows it once. */
  streakNotice: { kind: 'restDay' | 'milestone'; days: number } | null;
  ritual: RitualProgress;
  /** Completed ritual steps per day (0–3), used for streak insights and the calendar. */
  history: Record<string, number>;
  stats: { listeningSeconds: number; affirmationsViewed: number; sessionsCompleted: number };
  favorites: string[];

  clearStreakNotice(): void;
  completeRitualStep(step: RitualStep): { ritualJustCompleted: boolean };
  registerActivity(): void;
  addListeningSeconds(seconds: number): void;
  recordSessionCompleted(): void;
  recordAffirmationViewed(): void;
  toggleFavorite(affirmationId: string): boolean;
}

const emptyRitual = (date: string): RitualProgress => ({ date, affirmation: false, audio: false, gratitude: false });

/** Whether a rest day can cover a missed day today. */
export const restDayAvailable = (streak: Streak, today = toDayKey()): boolean =>
  !streak.lastRestDay || daysBetween(streak.lastRestDay, today) > REST_DAY_EVERY;

const initialState = {
  streak: { current: 0, longest: 0, lastActiveDay: null, lastRestDay: null } as Streak,
  streakNotice: null as ProgressState['streakNotice'],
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
        if (done === 3) track('ritual_complete');
        return { ritualJustCompleted: done === 3 };
      },

      registerActivity: () => {
        const today = toDayKey();
        const { streak } = get();
        if (streak.lastActiveDay === today) return;
        const gap = streak.lastActiveDay === null ? Infinity : daysBetween(streak.lastActiveDay, today);
        // Missed exactly one day: a rest day keeps the streak alive (once a week).
        const rested = gap === 2 && streak.current > 0 && restDayAvailable(streak, today);
        const continued = gap === 1 || rested;
        const current = continued ? streak.current + 1 : 1;
        const milestone = (STREAK_MILESTONES as readonly number[]).includes(current);
        if (milestone) track('streak_milestone', { days: current });
        set({
          streak: {
            current,
            longest: Math.max(streak.longest, current),
            lastActiveDay: today,
            lastRestDay: rested && streak.lastActiveDay ? addDays(streak.lastActiveDay, 1) : (streak.lastRestDay ?? null),
          },
          streakNotice: milestone ? { kind: 'milestone', days: current } : rested ? { kind: 'restDay', days: current } : get().streakNotice,
        });
      },

      clearStreakNotice: () => set({ streakNotice: null }),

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

/** The streak shown to the user: kept through one missed day if a rest day is available. */
export const selectDisplayStreak = (s: ProgressState): number => {
  const last = s.streak.lastActiveDay;
  if (!last) return 0;
  const gap = daysBetween(last, toDayKey());
  if (gap <= 1) return s.streak.current;
  return gap === 2 && restDayAvailable(s.streak) ? s.streak.current : 0;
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
