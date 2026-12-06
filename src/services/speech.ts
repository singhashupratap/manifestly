import { Platform } from 'react-native';
import * as Speech from 'expo-speech';
import { create } from 'zustand';
import { usePlaybackStore } from '@/store/usePlaybackStore';
import * as engine from './audioEngine';

/**
 * Read-aloud (text-to-speech) for affirmations, using the phone's built-in voices.
 * Optionally plays the selected background sound underneath through the audio engine,
 * and follows its play / pause / stop (e.g. from the Now Playing bar or lock screen).
 */

export interface ReadAloudOptions {
  lines: string[];
  /** BCP-47 tag, e.g. "hi-IN". */
  language: string;
  voice?: string | null;
  rate: number;
  pitch?: number;
  /** Times each line is spoken. */
  repeat: number;
  /** Pause between lines (ms). */
  gapMs?: number;
  withMusic: boolean;
  title?: string;
  /** Speak only the first line once (free sample). */
  sample?: boolean;
}

interface ReadAloudState {
  status: 'idle' | 'speaking' | 'paused';
  index: number;
  total: number;
  current: string;
  sample: boolean;
}

const IDLE: ReadAloudState = { status: 'idle', index: 0, total: 0, current: '', sample: false };
export const useReadAloudStore = create<ReadAloudState>()(() => ({ ...IDLE }));

let queue: string[] = [];
let opts: ReadAloudOptions | null = null;
let token = 0;
let gapTimer: ReturnType<typeof setTimeout> | null = null;
let unsubscribe: (() => void) | null = null;

const set = (patch: Partial<ReadAloudState>) => useReadAloudStore.setState(patch);

function clearGap() {
  if (gapTimer) clearTimeout(gapTimer);
  gapTimer = null;
}

function speakAt(index: number) {
  if (!opts || index >= queue.length) {
    finish();
    return;
  }
  const my = ++token;
  set({ status: 'speaking', index, current: queue[index] });
  Speech.speak(queue[index], {
    language: opts.language,
    voice: opts.voice ?? undefined,
    rate: opts.rate,
    pitch: opts.pitch ?? 1,
    useApplicationAudioSession: Platform.OS === 'ios',
    onDone: () => {
      if (my !== token) return;
      clearGap();
      gapTimer = setTimeout(() => {
        if (my === token && useReadAloudStore.getState().status === 'speaking') speakAt(index + 1);
      }, opts?.gapMs ?? 1400);
    },
    onError: () => {
      if (my === token) finish();
    },
  });
}

function finish() {
  const hadMusic = opts?.withMusic;
  stopSpeechOnly();
  if (hadMusic) engine.stop();
}

function stopSpeechOnly() {
  token += 1;
  clearGap();
  void Speech.stop();
  unsubscribe?.();
  unsubscribe = null;
  queue = [];
  opts = null;
  set({ ...IDLE });
}

/** Mirrors pause / resume / stop of the background music onto the voice. */
function followEngine() {
  unsubscribe?.();
  unsubscribe = usePlaybackStore.subscribe((s, prev) => {
    if (!opts?.withMusic) return;
    const state = useReadAloudStore.getState();
    // Something else started playing (a meditation or a recording): step aside.
    if (s.title !== prev.title && s.status !== 'idle' && state.status !== 'idle') {
      stopSpeechOnly();
      return;
    }
    if (s.status === prev.status) return;
    if (s.status === 'idle' && state.status !== 'idle') stopSpeechOnly();
    else if (s.status === 'paused' && state.status === 'speaking') {
      token += 1;
      clearGap();
      void Speech.stop();
      set({ status: 'paused' });
    } else if (s.status === 'playing' && state.status === 'paused') speakAt(state.index);
  });
}

export async function readAloud(options: ReadAloudOptions) {
  stopReadAloud();
  const lines = options.sample ? options.lines.slice(0, 1) : options.lines;
  const repeat = options.sample ? 1 : Math.max(1, options.repeat);
  queue = lines.flatMap((l) => Array.from({ length: repeat }, () => l));
  if (queue.length === 0) return;
  opts = options;
  set({ total: queue.length, sample: !!options.sample });
  if (options.withMusic) {
    await engine.playVoiceSession([], { loop: true, title: options.title ?? 'Read aloud' });
    followEngine();
  }
  speakAt(0);
}

export function stopReadAloud() {
  const hadMusic = opts?.withMusic && usePlaybackStore.getState().status !== 'idle';
  stopSpeechOnly();
  if (hadMusic) engine.stop();
}

/** Installed voices for a language ("hi-IN" also matches "hi_IN" and "hi"). */
export async function voicesFor(language: string): Promise<Speech.Voice[]> {
  try {
    const all = await Speech.getAvailableVoicesAsync();
    const code = language.slice(0, 2).toLowerCase();
    const region = language.slice(3).toUpperCase();
    const matches = all.filter((v) => v.language.replace('_', '-').toLowerCase().startsWith(code));
    // Same-region voices first, then enhanced quality, then by name.
    return matches.sort(
      (a, b) =>
        Number(b.language.toUpperCase().endsWith(region)) - Number(a.language.toUpperCase().endsWith(region)) ||
        Number(b.quality === Speech.VoiceQuality.Enhanced) - Number(a.quality === Speech.VoiceQuality.Enhanced) ||
        a.name.localeCompare(b.name),
    );
  } catch {
    return [];
  }
}
