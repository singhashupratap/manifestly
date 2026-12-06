import type { Soundscape } from '@/types';

/**
 * Bundled loops synthesised by `scripts/generate-audio.mjs` (royalty-free, offline).
 * Free users get two beds; the rest form the Pro "Full Frequency Library".
 */
export const SOUNDSCAPES: Soundscape[] = [
  {
    id: 'freq-432',
    title: '432Hz Healing',
    subtitle: 'Warm, grounding tone',
    kind: 'frequency',
    source: require('../../assets/audio/freq-432.wav'),
    isFree: true,
  },
  {
    id: 'soft-rain',
    title: 'Soft Rain',
    subtitle: 'Gentle rainfall',
    kind: 'nature',
    source: require('../../assets/audio/soft-rain.wav'),
    isFree: true,
  },
  {
    id: 'freq-528',
    title: '528Hz Abundance',
    subtitle: 'The "love frequency"',
    kind: 'frequency',
    source: require('../../assets/audio/freq-528.wav'),
    isFree: false,
  },
  {
    id: 'lofi-ambient',
    title: 'Lo-Fi Ambient',
    subtitle: 'Dreamy chords & vinyl',
    kind: 'ambient',
    source: require('../../assets/audio/lofi-ambient.wav'),
    isFree: false,
  },
  {
    id: 'freq-396',
    title: '396Hz Release',
    subtitle: 'Let go of fear',
    kind: 'frequency',
    source: require('../../assets/audio/freq-396.wav'),
    isFree: false,
  },
  {
    id: 'freq-639',
    title: '639Hz Harmony',
    subtitle: 'Connection & relationships',
    kind: 'frequency',
    source: require('../../assets/audio/freq-639.wav'),
    isFree: false,
  },
  {
    id: 'ocean-waves',
    title: 'Ocean Waves',
    subtitle: 'Slow rolling surf',
    kind: 'nature',
    source: require('../../assets/audio/ocean-waves.wav'),
    isFree: false,
  },
  {
    id: 'deep-sleep',
    title: 'Deep Sleep Drone',
    subtitle: 'Low delta pulse',
    kind: 'ambient',
    source: require('../../assets/audio/deep-sleep.wav'),
    isFree: false,
  },
];

export const CHIME_SOURCE: number = require('../../assets/audio/chime.wav');

export const DEFAULT_SOUNDSCAPE_ID = 'freq-432';

export function getSoundscape(id: string | null | undefined): Soundscape {
  return SOUNDSCAPES.find((s) => s.id === id) ?? SOUNDSCAPES[0];
}

export const SLEEP_TIMER_OPTIONS = [5, 15, 30, 60] as const;
export type SleepTimerMinutes = (typeof SLEEP_TIMER_OPTIONS)[number];
