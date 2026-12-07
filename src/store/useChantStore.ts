import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { addDays, toDayKey } from '@/lib/dates';
import { zustandStorage } from '@/lib/storage';
import { track } from '@/services/analytics';

export const CHANT_TARGETS = [10, 21, 51, 100, 108] as const;
export const MAX_CHANT_TARGET = 100_000;

interface ChantState {
  target: number;
  /** Count in the current round. */
  count: number;
  /** What is being chanted (affirmation id), so a round resumes on the same text. */
  affirmationId: string | null;
  /** Total chants per day (YYYY-MM-DD). */
  days: Record<string, number>;
  lifetime: number;
  roundsCompleted: number;
  bestRound: number;

  setTarget(target: number): void;
  setAffirmation(id: string | null): void;
  /** Adds one chant. Returns true when this chant reached the target. */
  increment(): boolean;
  undo(): void;
  resetRound(): void;
}

export const useChantStore = create<ChantState>()(
  persist(
    (set, get) => ({
      target: 108,
      count: 0,
      affirmationId: null,
      days: {},
      lifetime: 0,
      roundsCompleted: 0,
      bestRound: 0,

      setTarget: (target) => set({ target: Math.max(1, Math.min(MAX_CHANT_TARGET, Math.round(target))) }),
      setAffirmation: (affirmationId) => {
        if (get().affirmationId !== affirmationId) set({ affirmationId, count: 0 });
      },

      increment: () => {
        const { count, target, days, lifetime, roundsCompleted, bestRound } = get();
        const next = count + 1;
        const day = toDayKey();
        const reached = next === target;
        set({
          count: next,
          lifetime: lifetime + 1,
          days: { ...days, [day]: (days[day] ?? 0) + 1 },
          roundsCompleted: reached ? roundsCompleted + 1 : roundsCompleted,
          bestRound: Math.max(bestRound, next),
        });
        if (reached) track('chant_complete', { target });
        return reached;
      },

      undo: () => {
        const { count, days, lifetime } = get();
        if (count === 0) return;
        const day = toDayKey();
        set({ count: count - 1, lifetime: Math.max(0, lifetime - 1), days: { ...days, [day]: Math.max(0, (days[day] ?? 0) - 1) } });
      },

      resetRound: () => set({ count: 0 }),
    }),
    { name: 'chant.v1', version: 1, storage: zustandStorage },
  ),
);

export const resetChantStore = () =>
  useChantStore.setState({ target: 108, count: 0, affirmationId: null, days: {}, lifetime: 0, roundsCompleted: 0, bestRound: 0 });

/** Consecutive days (ending today or yesterday) with at least one chant. */
export function chantStreak(days: Record<string, number>, today: string = toDayKey()): number {
  let day = (days[today] ?? 0) > 0 ? today : addDays(today, -1);
  let n = 0;
  while ((days[day] ?? 0) > 0) {
    n += 1;
    day = addDays(day, -1);
  }
  return n;
}
