import type { RecordingMood } from '@/types';

/** Mood tags for the user's own recordings. */
export const MOODS: { id: RecordingMood; label: string; emoji: string }[] = [
  { id: 'morning', label: 'Morning', emoji: '🌅' },
  { id: 'sleep', label: 'Sleep', emoji: '🌙' },
  { id: 'wealth', label: 'Wealth', emoji: '💰' },
  { id: 'love', label: 'Love', emoji: '💗' },
  { id: 'health', label: 'Health', emoji: '🌿' },
  { id: 'calm', label: 'Calm', emoji: '🕊️' },
];
export const moodMeta = (id: RecordingMood | undefined) => MOODS.find((m) => m.id === id);
