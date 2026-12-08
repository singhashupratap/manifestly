import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { addDays, toDayKey } from '@/lib/dates';
import { zustandStorage } from '@/lib/storage';
import { track } from '@/services/analytics';

/** Streak lengths that earn a badge. */
export const VOICE_BADGES = [3, 7, 21, 40, 108] as const;
const KEEP_DAYS = 400;

interface VoiceStreakState {
  /** Day keys (YYYY-MM-DD) on which the user listened to their own voice, oldest first. */
  days: string[];
  best: number;
  /** Set when today's listen is first recorded, so the screen can celebrate (not persisted). */
  celebration: { streak: number; badge: number | null; at: number } | null;
  markListened(): void;
  listenedToday(): boolean;
  clearCelebration(): void;
}

/** Consecutive days ending today (or yesterday, so a streak isn't "lost" before today's listen). */
export function currentVoiceStreak(days: string[], today: string = toDayKey()): number {
  const set = new Set(days);
  let day = set.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (set.has(day)) {
    n += 1;
    day = addDays(day, -1);
  }
  return n;
}

/** The next badge to aim for, or null once every badge is earned. */
export const nextVoiceBadge = (streak: number) => VOICE_BADGES.find((b) => b > streak) ?? null;

export const useVoiceStreakStore = create<VoiceStreakState>()(
  persist(
    (set, get) => ({
      days: [],
      best: 0,
      celebration: null,

      markListened: () => {
        const today = toDayKey();
        if (get().days.includes(today)) return;
        const days = [...get().days, today].slice(-KEEP_DAYS);
        const streak = currentVoiceStreak(days, today);
        const badge = (VOICE_BADGES as readonly number[]).includes(streak) ? streak : null;
        set({ days, best: Math.max(get().best, streak), celebration: { streak, badge, at: Date.now() } });
        track('voice_streak_day', { streak });
      },

      listenedToday: () => get().days.includes(toDayKey()),

      clearCelebration: () => set({ celebration: null }),
    }),
    { name: 'voice-streak.v1', version: 1, storage: zustandStorage, partialize: (s) => ({ days: s.days, best: s.best }) },
  ),
);

export const resetVoiceStreakStore = () => useVoiceStreakStore.setState({ days: [], best: 0, celebration: null });
