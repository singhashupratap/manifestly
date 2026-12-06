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
  /** Seconds a free user may hear of a Pro meditation; null for full sessions. */
  previewLimit: number | null;
  /** Soundscape currently playing for the meditation (can be changed mid-session). */
  bedId: string | null;
}

/** Transient upsell signals; not reset when playback stops so screens can react to them. */
export interface PreviewSignals {
  /** Meditation whose free preview just ran out. */
  previewEndedId: string | null;
  /** Locked soundscape being auditioned in the mixer, with its end time (epoch ms). */
  soundPreview: { id: string; endsAt: number } | null;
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
  previewLimit: null,
  bedId: null,
};

/** Live (non-persisted) playback state, written only by `services/audioEngine`. */
export const usePlaybackStore = create<PlaybackState & PreviewSignals>()(() => ({ ...IDLE_PLAYBACK, previewEndedId: null, soundPreview: null }));
