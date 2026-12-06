import { Platform } from 'react-native';
import { createAudioPlayer, type AudioPlayer, type AudioStatus } from 'expo-audio';
import { CHIME_SOURCE, getSoundscape } from '@/data/soundscapes';
import { cueAt } from '@/data/meditations';
import { useAudioLibraryStore } from '@/store/useAudioLibraryStore';
import { IDLE_PLAYBACK, usePlaybackStore } from '@/store/usePlaybackStore';
import { selectTodayRitual, useProgressStore } from '@/store/useProgressStore';
import type { Meditation, VoiceRecording } from '@/types';
import { configureAudioSession } from './audioSession';
import { mediaUri, meditationVoiceUrl } from './mediaFiles';

/**
 * Global audio engine. Two layers run for every session:
 *  - `music`: a looping soundscape bed (frequency / nature / ambient)
 *  - `voice`: the user's recordings, or a meditation's voice track
 * Players live outside React so playback continues across screens and with the screen locked.
 */

const TICK_MS = 500;
const VOICE_GAP_MS = 1200;
const FADE_OUT_MS = 10_000;
const RITUAL_LISTEN_SECONDS = 60;
const VOICE_LOAD_TIMEOUT_MS = 8000;
const BED_UNDER_VOICE = 0.35;

type Session =
  | { kind: 'voice'; recordings: VoiceRecording[]; index: number; loop: boolean }
  | { kind: 'meditation'; meditation: Meditation; voice: boolean; clock: number; startedAt: number };

let voice: AudioPlayer | null = null;
let music: AudioPlayer | null = null;
let session: Session | null = null;
let ticker: ReturnType<typeof setInterval> | null = null;
let gapTimer: ReturnType<typeof setTimeout> | null = null;
let voiceLoadTimer: ReturnType<typeof setTimeout> | null = null;
let lastTick = 0;
let unflushedListen = 0;
let sessionListen = 0;
let ritualMarked = false;
let fade = 1;

const set = (patch: Partial<typeof IDLE_PLAYBACK>) => usePlaybackStore.setState(patch);
const get = () => usePlaybackStore.getState();

function ensurePlayers() {
  if (!voice) {
    voice = createAudioPlayer(null, { updateInterval: 250 });
    voice.addListener('playbackStatusUpdate', onVoiceStatus);
  }
  if (!music) music = createAudioPlayer(null, { updateInterval: 1000 });
  return { voice, music };
}

function mixerVolumes() {
  const { voiceVolume, musicVolume } = useAudioLibraryStore.getState().mixer;
  return { voiceVolume, musicVolume };
}

function applyVolumes() {
  if (!voice || !music) return;
  const { voiceVolume, musicVolume } = mixerVolumes();
  const bedScale = session?.kind === 'meditation' && session.voice ? BED_UNDER_VOICE : 1;
  voice.volume = voiceVolume * fade;
  music.volume = musicVolume * bedScale * fade;
}

function startBed(soundscapeId: string) {
  const { music: bed } = ensurePlayers();
  bed.replace(getSoundscape(soundscapeId).source);
  bed.loop = true;
  bed.play();
}

function lockScreen(title: string, subtitle: string) {
  if (Platform.OS === 'web' || !music) return;
  try {
    music.setActiveForLockScreen(true, { title, artist: subtitle || 'Manifest', albumTitle: 'Manifest' });
  } catch (e) {
    if (__DEV__) console.warn('[audio] lock screen controls unavailable', e);
  }
}

function startTicker() {
  lastTick = Date.now();
  if (ticker) return;
  ticker = setInterval(tick, TICK_MS);
}

function clearTimers() {
  if (ticker) clearInterval(ticker);
  if (gapTimer) clearTimeout(gapTimer);
  if (voiceLoadTimer) clearTimeout(voiceLoadTimer);
  ticker = null;
  gapTimer = null;
  voiceLoadTimer = null;
}

function flushListening() {
  if (unflushedListen >= 1) {
    useProgressStore.getState().addListeningSeconds(unflushedListen);
    unflushedListen = 0;
  }
}

function tick() {
  const now = Date.now();
  const dt = (now - lastTick) / 1000;
  lastTick = now;
  const state = get();
  if (!session || state.status !== 'playing') return;

  unflushedListen += dt;
  sessionListen += dt;
  if (unflushedListen >= 15) flushListening();
  if (!ritualMarked && sessionListen >= RITUAL_LISTEN_SECONDS) {
    ritualMarked = true;
    useProgressStore.getState().completeRitualStep('audio');
  }

  // Sleep timer: gentle fade over the final seconds, then stop.
  if (state.sleepEndsAt) {
    const left = state.sleepEndsAt - now;
    if (left <= 0) {
      stop();
      return;
    }
    const nextFade = left < FADE_OUT_MS ? Math.max(0, left / FADE_OUT_MS) : 1;
    if (Math.abs(nextFade - fade) > 0.01) {
      fade = nextFade;
      applyVolumes();
    }
  }

  if (session.kind === 'meditation') {
    const duration = state.duration ?? session.meditation.durationSec;
    if (session.voice && voice) {
      set({ position: voice.currentTime });
    } else {
      session.clock = Math.min(duration, session.clock + dt);
      set({ position: session.clock });
      if (session.clock >= duration) finishMeditation();
    }
  }
}

function onVoiceStatus(status: AudioStatus) {
  if (!session) return;
  if (session.kind === 'meditation' && session.voice) {
    if (status.isLoaded && voiceLoadTimer) {
      clearTimeout(voiceLoadTimer);
      voiceLoadTimer = null;
      if (status.duration > 0) set({ duration: status.duration });
    }
    if (status.didJustFinish) finishMeditation();
    return;
  }
  if (session.kind === 'voice' && status.didJustFinish) {
    const s = session;
    const next = s.index + 1;
    if (next >= s.recordings.length && !s.loop) {
      stop();
      return;
    }
    gapTimer = setTimeout(() => {
      gapTimer = null;
      if (session !== s || get().status !== 'playing') return;
      playRecordingAt(next % s.recordings.length);
    }, VOICE_GAP_MS);
  }
}

function playRecordingAt(index: number) {
  if (!session || session.kind !== 'voice' || !voice) return;
  const rec = session.recordings[index];
  if (!rec) return;
  session.index = index;
  voice.replace({ uri: mediaUri(rec.uri) });
  voice.loop = false;
  applyVolumes();
  voice.play();
  set({ recordingId: rec.id, subtitle: rec.title, position: 0 });
}

function beginSession(next: Session, meta: { title: string; subtitle: string; duration: number | null; cueMode: boolean; loop: boolean; meditationId: string | null }) {
  stop();
  session = next;
  sessionListen = 0;
  ritualMarked = selectTodayRitual(useProgressStore.getState()).audio;
  fade = 1;
  const minutes = useAudioLibraryStore.getState().sleepTimerMinutes;
  set({
    ...IDLE_PLAYBACK,
    status: 'playing',
    kind: next.kind,
    title: meta.title,
    subtitle: meta.subtitle,
    duration: meta.duration,
    cueMode: meta.cueMode,
    loop: meta.loop,
    meditationId: meta.meditationId,
    sleepEndsAt: minutes ? Date.now() + minutes * 60_000 : null,
  });
  startTicker();
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Plays recordings in order over the selected soundscape. With `loop`, cycles forever
 * (Sleep Loop Mode). With no recordings, plays the soundscape alone.
 */
export async function playVoiceSession(recordings: VoiceRecording[], options: { loop: boolean; title?: string }) {
  await configureAudioSession('playback');
  ensurePlayers();
  const soundscapeId = useAudioLibraryStore.getState().mixer.soundscapeId;
  const bed = getSoundscape(soundscapeId);
  beginSession(
    { kind: 'voice', recordings, index: 0, loop: options.loop },
    {
      title: options.title ?? (recordings.length > 1 ? 'My Affirmations' : recordings[0]?.title ?? bed.title),
      subtitle: recordings[0]?.title ?? bed.title,
      duration: null,
      cueMode: false,
      loop: options.loop,
      meditationId: null,
    },
  );
  startBed(soundscapeId);
  applyVolumes();
  if (recordings.length > 0) playRecordingAt(0);
  lockScreen(get().title, `with ${bed.title}`);
}

/** Plays a guided meditation: its voice track when available, otherwise the bed with timed cues. */
export async function playMeditation(meditation: Meditation, downloadedPath: string | null) {
  await configureAudioSession('playback');
  const { voice: v } = ensurePlayers();
  const voiceUri = downloadedPath ? mediaUri(downloadedPath) : meditationVoiceUrl(meditation.id);
  const hasVoice = voiceUri !== null;
  beginSession(
    { kind: 'meditation', meditation, voice: hasVoice, clock: 0, startedAt: Date.now() },
    {
      title: meditation.title,
      subtitle: getSoundscape(meditation.bedSoundscapeId).title,
      duration: meditation.durationSec,
      cueMode: !hasVoice,
      loop: false,
      meditationId: meditation.id,
    },
  );
  startBed(meditation.bedSoundscapeId);
  if (hasVoice && voiceUri) {
    v.replace({ uri: voiceUri });
    v.loop = false;
    v.play();
    // If the remote track can't load (offline, missing file), fall back to on-screen cues.
    voiceLoadTimer = setTimeout(() => {
      voiceLoadTimer = null;
      if (session?.kind === 'meditation' && session.voice && !voice?.isLoaded) {
        voice?.pause();
        session.voice = false;
        set({ cueMode: true, duration: meditation.durationSec });
        applyVolumes();
      }
    }, VOICE_LOAD_TIMEOUT_MS);
  }
  applyVolumes();
  lockScreen(meditation.title, 'Guided meditation');
}

function finishMeditation() {
  if (session?.kind !== 'meditation') return;
  useProgressStore.getState().recordSessionCompleted();
  useProgressStore.getState().completeRitualStep('audio');
  stop();
  playChime();
}

export function playChime() {
  if (Platform.OS === 'web') return;
  const chime = createAudioPlayer(CHIME_SOURCE);
  chime.volume = 0.6;
  chime.play();
  setTimeout(() => chime.remove(), 5000);
}

export function pause() {
  if (get().status !== 'playing') return;
  voice?.pause();
  music?.pause();
  if (gapTimer) {
    clearTimeout(gapTimer);
    gapTimer = null;
  }
  flushListening();
  set({ status: 'paused' });
}

export function resume() {
  if (get().status !== 'paused' || !session) return;
  lastTick = Date.now();
  music?.play();
  if (session.kind === 'voice') {
    // If paused in the gap between recordings, move on to the next one.
    if (voice && voice.isLoaded && voice.currentTime < voice.duration - 0.25) voice.play();
    else if (session.recordings.length > 0) playRecordingAt((session.index + 1) % session.recordings.length);
  } else if (session.voice) {
    voice?.play();
  }
  set({ status: 'playing' });
}

export function togglePlayPause() {
  if (get().status === 'playing') pause();
  else resume();
}

export function stop() {
  clearTimers();
  flushListening();
  voice?.pause();
  music?.pause();
  if (music && Platform.OS !== 'web') {
    try {
      music.clearLockScreenControls();
    } catch {
      // Not active.
    }
  }
  session = null;
  fade = 1;
  usePlaybackStore.setState({ ...IDLE_PLAYBACK });
}

export async function seekTo(seconds: number) {
  if (session?.kind !== 'meditation') return;
  const duration = get().duration ?? session.meditation.durationSec;
  const target = Math.max(0, Math.min(duration - 1, seconds));
  if (session.voice && voice) await voice.seekTo(target);
  else session.clock = target;
  set({ position: target });
}

export function seekBy(delta: number) {
  return seekTo(get().position + delta);
}

/** Re-applies mixer volumes (call after the user moves a slider). */
export function refreshVolumes() {
  applyVolumes();
}

/** Switches the bed of a running voice session to the mixer's current soundscape. */
export function refreshSoundscape() {
  if (session?.kind !== 'voice') return;
  const id = useAudioLibraryStore.getState().mixer.soundscapeId;
  startBed(id);
  applyVolumes();
  if (get().status === 'paused') music?.pause();
}

/** Starts, changes or clears the sleep timer for the current session. */
export function setSleepTimer(minutes: number | null) {
  fade = 1;
  applyVolumes();
  set({ sleepEndsAt: minutes && get().status !== 'idle' ? Date.now() + minutes * 60_000 : null });
}

/** The cue to show for a meditation at the current position. */
export function currentCue(meditation: Meditation, position: number) {
  return cueAt(meditation, position);
}
