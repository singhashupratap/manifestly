import { create } from 'zustand';

export type PlaybackKind = 'voice' | 'meditation';

export interface PlaybackState {
  status: 'idle' | 'loading' | 'playing' | 'paused';
  kind: PlaybackKind | null;
  title: string;
  subtitle: string;
  /** Meditation being played, if any. */
  meditationId: string | null;
  /** Recording currently speaking in a voice session. */
  recordingId: string | null;
  /** Seconds. */
  position: number;
  /** Seconds; null for endless loops. */
  duration: number | null;
  /** True when a meditation is guided by on-screen cues over a bed (no voice track). */
  cueMode: boolean;
  /** Epoch ms when the sleep timer stops playback. */
  sleepEndsAt: number | null;
  loop: boolean;
}

export const IDLE_PLAYBACK: PlaybackState = {
  status: 'idle',
  kind: null,
  title: '',
  subtitle: '',
  meditationId: null,
  recordingId: null,
  position: 0,
  duration: null,
  cueMode: false,
  sleepEndsAt: null,
  loop: false,
};

/** Live (non-persisted) playback state, written only by `services/audioEngine`. */
export const usePlaybackStore = create<PlaybackState>()(() => ({ ...IDLE_PLAYBACK }));
