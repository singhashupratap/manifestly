import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_SOUNDSCAPE_ID, getSoundscape, type SleepTimerMinutes } from '@/data/soundscapes';
import { canAddRecording, canDownloadMeditation, canUseSleepTimer, canUseSoundscape } from '@/features/gating';
import { zustandStorage } from '@/lib/storage';
import type { GateResult, VoiceRecording } from '@/types';
import { getTier } from './useSubscriptionStore';
import { track } from '@/services/analytics';

/** Background music level out of 1 (the voice is always 1). Low, so the voice stays clear. */
export const DEFAULT_MUSIC_VOLUME = 0.05;
/** Earlier defaults; a user still on one of them gets the new default. */
const OLD_DEFAULT_MUSIC_VOLUMES = [0.45, 0.8];

interface MixerSettings {
  soundscapeId: string;
  voiceVolume: number;
  musicVolume: number;
}

interface AudioLibraryState {
  recordings: VoiceRecording[];
  mixer: MixerSettings;
  sleepTimerMinutes: SleepTimerMinutes | null;
  /** meditationId -> document-relative path of the downloaded voice track (see `mediaUri`). */
  downloads: Record<string, string>;

  addRecording(recording: VoiceRecording): GateResult;
  renameRecording(id: string, title: string): void;
  setRecordingRepeat(id: string, repeat: number): void;
  /** Removes the entry and returns it so the caller can delete the file. */
  removeRecording(id: string): VoiceRecording | null;
  setSoundscape(soundscapeId: string): GateResult;
  setVolumes(patch: Partial<Pick<MixerSettings, 'voiceVolume' | 'musicVolume'>>): void;
  setSleepTimer(minutes: SleepTimerMinutes | null): GateResult;
  setDownload(meditationId: string, uri: string): GateResult;
  removeDownload(meditationId: string): string | null;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

const initialState = {
  recordings: [] as VoiceRecording[],
  mixer: { soundscapeId: DEFAULT_SOUNDSCAPE_ID, voiceVolume: 1, musicVolume: DEFAULT_MUSIC_VOLUME },
  sleepTimerMinutes: null as SleepTimerMinutes | null,
  downloads: {} as Record<string, string>,
};

export const useAudioLibraryStore = create<AudioLibraryState>()(
  persist(
    (set, get) => ({
      ...initialState,

      addRecording: (recording) => {
        const gate = canAddRecording(getTier(), get().recordings.length);
        if (gate.allowed) {
          set((s) => ({ recordings: [recording, ...s.recordings] }));
          track('recording_saved');
        }
        return gate;
      },

      setRecordingRepeat: (id, repeat) =>
        set((s) => ({ recordings: s.recordings.map((r) => (r.id === id ? { ...r, repeat: Math.max(0, Math.round(repeat)) } : r)) })),

      renameRecording: (id, title) =>
        set((s) => ({
          recordings: s.recordings.map((r) => (r.id === id ? { ...r, title: title.trim() || r.title } : r)),
        })),

      removeRecording: (id) => {
        const removed = get().recordings.find((r) => r.id === id) ?? null;
        set((s) => ({ recordings: s.recordings.filter((r) => r.id !== id) }));
        return removed;
      },

      setSoundscape: (soundscapeId) => {
        const gate = canUseSoundscape(getTier(), getSoundscape(soundscapeId));
        if (gate.allowed) set((s) => ({ mixer: { ...s.mixer, soundscapeId } }));
        return gate;
      },

      setVolumes: (patch) =>
        set((s) => ({
          mixer: {
            ...s.mixer,
            ...(patch.voiceVolume !== undefined ? { voiceVolume: clamp01(patch.voiceVolume) } : {}),
            ...(patch.musicVolume !== undefined ? { musicVolume: clamp01(patch.musicVolume) } : {}),
          },
        })),

      setSleepTimer: (minutes) => {
        if (minutes === null) {
          set({ sleepTimerMinutes: null });
          return { allowed: true };
        }
        const gate = canUseSleepTimer(getTier());
        if (gate.allowed) set({ sleepTimerMinutes: minutes });
        return gate;
      },

      setDownload: (meditationId, uri) => {
        const gate = canDownloadMeditation(getTier());
        if (gate.allowed) set((s) => ({ downloads: { ...s.downloads, [meditationId]: uri } }));
        return gate;
      },

      removeDownload: (meditationId) => {
        const uri = get().downloads[meditationId] ?? null;
        set((s) => {
          const { [meditationId]: _removed, ...rest } = s.downloads;
          return { downloads: rest };
        });
        return uri;
      },
    }),
    {
      name: 'audio-library.v1',
      version: 4,
      storage: zustandStorage,
      migrate: (persisted, version) => {
        const p = persisted as { mixer?: MixerSettings };
        // v3: music drowned the voice. Move anyone still on an old default to 5%; keep a level the user chose.
        if (version < 3 && p.mixer && OLD_DEFAULT_MUSIC_VOLUMES.some((v) => Math.abs(p.mixer!.musicVolume - v) < 0.001)) {
          p.mixer = { ...p.mixer, musicVolume: DEFAULT_MUSIC_VOLUME };
        }
        // v4: Soft Rain is the new default bed; move anyone still on the old 432Hz default.
        if (version < 4 && p.mixer && p.mixer.soundscapeId === 'freq-432') {
          p.mixer = { ...p.mixer, soundscapeId: DEFAULT_SOUNDSCAPE_ID };
        }
        return p as never;
      },
      partialize: (s) => ({
        recordings: s.recordings,
        mixer: s.mixer,
        sleepTimerMinutes: s.sleepTimerMinutes,
        downloads: s.downloads,
      }),
    },
  ),
);

/** Mixer soundscape the current plan may actually play (falls back to the free default). */
export function resolveSoundscapeId(soundscapeId: string): string {
  return canUseSoundscape(getTier(), getSoundscape(soundscapeId)).allowed ? soundscapeId : DEFAULT_SOUNDSCAPE_ID;
}

export const resetAudioLibraryStore = () => useAudioLibraryStore.setState({ ...initialState });
