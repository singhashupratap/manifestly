import type { Soundscape } from '@/types';

/**
 * Bundled loops synthesised by `scripts/generate-audio.mjs` (royalty-free, offline).
 * Free users get two beds (and can preview the rest); the rest form the Pro "Sound Library".
 */
export const SOUNDSCAPES: Soundscape[] = [
  {
    id: 'soft-rain',
    title: 'Soft Rain',
    subtitle: 'Gentle rainfall',
    kind: 'nature',
    source: require('../../assets/audio/soft-rain.m4a'),
    isFree: true,
  },
  {
    id: 'freq-432',
    title: '432Hz Healing',
    subtitle: 'Warm, grounding tone',
    kind: 'frequency',
    source: require('../../assets/audio/freq-432.m4a'),
    isFree: true,
  },
  {
    id: 'gentle-piano',
    title: 'Gentle Piano',
    subtitle: 'Slow, warm arpeggios',
    kind: 'music',
    source: require('../../assets/audio/gentle-piano.m4a'),
    isFree: false,
  },
  {
    id: 'celestial-pads',
    title: 'Celestial Pads',
    subtitle: 'Starlit synth & harp sparkles',
    kind: 'music',
    source: require('../../assets/audio/celestial-pads.m4a'),
    isFree: false,
  },
  {
    id: 'crystal-harp',
    title: 'Crystal Harp',
    subtitle: 'Flowing pentatonic harp',
    kind: 'music',
    source: require('../../assets/audio/crystal-harp.m4a'),
    isFree: false,
  },
  {
    id: 'singing-bowls',
    title: 'Singing Bowls',
    subtitle: 'Tibetan-style bowl resonance',
    kind: 'music',
    source: require('../../assets/audio/singing-bowls.m4a'),
    isFree: false,
  },
  {
    id: 'forest-dawn',
    title: 'Forest Dawn',
    subtitle: 'Breeze, stream & birdsong',
    kind: 'nature',
    source: require('../../assets/audio/forest-dawn.m4a'),
    isFree: false,
  },
  {
    id: 'night-crickets',
    title: 'Summer Night',
    subtitle: 'Crickets under the stars',
    kind: 'nature',
    source: require('../../assets/audio/night-crickets.m4a'),
    isFree: false,
  },
  {
    id: 'theta-binaural',
    title: 'Theta Binaural',
    subtitle: '6Hz focus beat · use headphones',
    kind: 'frequency',
    source: require('../../assets/audio/theta-binaural.m4a'),
    isFree: false,
  },
  {
    id: 'brown-noise',
    title: 'Brown Noise',
    subtitle: 'Deep, steady hush',
    kind: 'ambient',
    source: require('../../assets/audio/brown-noise.m4a'),
    isFree: false,
  },
  {
    id: 'freq-528',
    title: '528Hz Abundance',
    subtitle: 'The "love frequency"',
    kind: 'frequency',
    source: require('../../assets/audio/freq-528.m4a'),
    isFree: false,
  },
  {
    id: 'lofi-ambient',
    title: 'Lo-Fi Ambient',
    subtitle: 'Dreamy chords & vinyl',
    kind: 'ambient',
    source: require('../../assets/audio/lofi-ambient.m4a'),
    isFree: false,
  },
  {
    id: 'freq-396',
    title: '396Hz Release',
    subtitle: 'Let go of fear',
    kind: 'frequency',
    source: require('../../assets/audio/freq-396.m4a'),
    isFree: false,
  },
  {
    id: 'freq-639',
    title: '639Hz Harmony',
    subtitle: 'Connection & relationships',
    kind: 'frequency',
    source: require('../../assets/audio/freq-639.m4a'),
    isFree: false,
  },
  {
    id: 'ocean-waves',
    title: 'Ocean Waves',
    subtitle: 'Slow rolling surf',
    kind: 'nature',
    source: require('../../assets/audio/ocean-waves.m4a'),
    isFree: false,
  },
  {
    id: 'deep-sleep',
    title: 'Deep Sleep Drone',
    subtitle: 'Low delta pulse',
    kind: 'ambient',
    source: require('../../assets/audio/deep-sleep.m4a'),
    isFree: false,
  },
];

export const CHIME_SOURCE: number = require('../../assets/audio/chime.m4a');

/** Music under your own voice by default: soft and wordless, so the voice stays clear. */
export const DEFAULT_SOUNDSCAPE_ID = 'soft-rain';

export function getSoundscape(id: string | null | undefined): Soundscape {
  return SOUNDSCAPES.find((s) => s.id === id) ?? SOUNDSCAPES[0];
}

export const SLEEP_TIMER_OPTIONS = [5, 15, 30, 60] as const;
export type SleepTimerMinutes = (typeof SLEEP_TIMER_OPTIONS)[number];
