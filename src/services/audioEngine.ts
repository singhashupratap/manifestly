import { Platform } from 'react-native';
import { createAudioPlayer, type AudioPlayer, type AudioStatus } from 'expo-audio';
import { config } from '@/lib/config';
import { CHIME_SOURCE, getSoundscape } from '@/data/soundscapes';
import { cueAt } from '@/data/meditations';
import { useAudioLibraryStore } from '@/store/useAudioLibraryStore';
import { IDLE_PLAYBACK, usePlaybackStore } from '@/store/usePlaybackStore';
import { selectTodayRitual, useProgressStore } from '@/store/useProgressStore';
import { useVoiceStreakStore } from '@/store/useVoiceStreakStore';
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
/** Seconds of your own voice that count as today's listen (or one whole recording, if shorter). */
const VOICE_STREAK_SECONDS = 10;
/** Music level under a spoken meditation, so the voice stays clear. */
const BED_UNDER_VOICE = 0.45;
/** How long free users can listen to a Pro meditation before the upsell. */
export const MEDITATION_PREVIEW_SECONDS = 60;
/** How long free users can audition a locked soundscape. */
export const SOUND_PREVIEW_SECONDS = 20;

type Session =
  | { kind: 'voice'; recordings: VoiceRecording[]; index: number; loop: boolean; repeat: number }
  | { kind: 'meditation'; meditation: Meditation; voice: boolean; clock: number; startedAt: number; previewLimit: number | null };

let voice: AudioPlayer | null = null;
let music: AudioPlayer | null = null;
let previewPlayer: AudioPlayer | null = null;
let previewTimer: ReturnType<typeof setTimeout> | null = null;
let session: Session | null = null;
let ticker: ReturnType<typeof setInterval> | null = null;
let gapTimer: ReturnType<typeof setTimeout> | null = null;
let voiceLoadTimer: ReturnType<typeof setTimeout> | null = null;
/** Trim start to seek to once the current recording has loaded (seconds). */
let pendingSeek: number | null = null;
let voiceHeard = 0;
let streakMarked = false;
let lastTick = 0;
let unflushedListen = 0;
let sessionListen = 0;
let ritualMarked = false;
let fade = 1;

const set = (patch: Partial<ReturnType<typeof usePlaybackStore.getState>>) => usePlaybackStore.setState(patch);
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
    music.setActiveForLockScreen(true, { title, artist: subtitle || config.appName, albumTitle: config.appName });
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
  // Voice streak: hearing your own recordings for a few seconds counts for today.
  if (session.kind === 'voice' && session.recordings.length > 0 && session.recordings[0].id !== 'preview-take' && !streakMarked && voice?.playing) {
    voiceHeard += dt;
    if (voiceHeard >= VOICE_STREAK_SECONDS) {
      streakMarked = true;
      useVoiceStreakStore.getState().markListened();
    }
  }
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
    let pos: number;
    if (session.voice && voice) {
      pos = voice.currentTime;
      set({ position: pos });
    } else {
      session.clock = Math.min(duration, session.clock + dt);
      pos = session.clock;
      set({ position: pos });
      if (session.clock >= duration && session.previewLimit === null) {
        finishMeditation();
        return;
      }
    }
    if (session.previewLimit !== null && pos >= session.previewLimit) endPreview();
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
    if (status.didJustFinish) {
      if (session.previewLimit !== null) endPreview();
      else finishMeditation();
    }
    return;
  }
  if (session.kind !== 'voice') return;
  if (status.isLoaded && pendingSeek !== null) {
    const target = pendingSeek;
    pendingSeek = null;
    void voice?.seekTo(target);
  }
  const rec = session.recordings[session.index];
  const trimEnd = rec?.trimEndMs ? rec.trimEndMs / 1000 : null;
  const start = rec?.trimStartMs ? rec.trimStartMs / 1000 : 0;
  if (status.playing) set({ position: Math.max(0, status.currentTime - start) });
  const reachedTrimEnd = trimEnd !== null && status.playing && status.currentTime >= trimEnd && pendingSeek === null;
  if (reachedTrimEnd) voice?.pause();
  if (status.didJustFinish || reachedTrimEnd) {
    // Hearing a whole recording (even a short one) also counts for the voice streak.
    if (!streakMarked && rec && rec.id !== 'preview-take') {
      streakMarked = true;
      useVoiceStreakStore.getState().markListened();
    }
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
  pendingSeek = rec.trimStartMs ? rec.trimStartMs / 1000 : null;
  applyVolumes();
  voice.play();
  const subtitle =
    session.repeat > 1 ? `${rec.title} · ${index + 1} of ${session.repeat}` : session.loop && session.repeat === 0 ? `${rec.title} · on repeat` : rec.title;
  const lengthMs = (rec.trimEndMs ?? rec.durationMs) - (rec.trimStartMs ?? 0);
  set({ recordingId: rec.id, subtitle, position: 0, duration: session.recordings.length === 1 ? lengthMs / 1000 : null });
}

function beginSession(
  next: Session,
  meta: { title: string; subtitle: string; duration: number | null; cueMode: boolean; loop: boolean; meditationId: string | null; previewLimit?: number | null; bedId: string },
) {
  stop();
  stopSoundPreview();
  session = next;
  sessionListen = 0;
  voiceHeard = 0;
  streakMarked = useVoiceStreakStore.getState().listenedToday();
  // Previews don't count toward the daily ritual.
  ritualMarked = !!meta.previewLimit || selectTodayRitual(useProgressStore.getState()).audio;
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
    previewLimit: meta.previewLimit ?? null,
    bedId: meta.bedId,
    previewEndedId: null,
    sleepEndsAt: minutes ? Date.now() + minutes * 60_000 : null,
  });
  startTicker();
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Plays recordings in order over the selected soundscape. With `loop`, cycles forever
 * (Sleep Loop Mode). With no recordings, plays the soundscape alone.
 */
export async function playVoiceSession(recordings: VoiceRecording[], options: { loop: boolean; title?: string; repeat?: number }) {
  // `repeat` plays one recording several times in a row (0 = endless, handled by `loop`).
  const repeat = recordings.length === 1 && options.repeat && options.repeat > 1 ? Math.min(options.repeat, 1000) : 1;
  if (repeat > 1) recordings = Array.from({ length: repeat }, () => recordings[0]);
  await configureAudioSession('playback');
  ensurePlayers();
  const soundscapeId = useAudioLibraryStore.getState().mixer.soundscapeId;
  const bed = getSoundscape(soundscapeId);
  beginSession(
    { kind: 'voice', recordings, index: 0, loop: options.loop, repeat: options.loop && options.repeat === 0 ? 0 : repeat },
    {
      title: options.title ?? (recordings.length > 1 && repeat === 1 ? 'My Affirmations' : recordings[0]?.title ?? bed.title),
      subtitle: recordings[0]?.title ?? bed.title,
      duration: null,
      cueMode: false,
      loop: options.loop,
      meditationId: null,
      bedId: soundscapeId,
    },
  );
  startBed(soundscapeId);
  applyVolumes();
  if (recordings.length > 0) playRecordingAt(0);
  lockScreen(get().title, `with ${bed.title}`);
}

/**
 * Plays a guided meditation: its voice track when available, otherwise the bed with timed cues.
 * `previewSec` limits a free user to the opening of a Pro session (then `previewEndedId` is set).
 * `bedId` overrides the meditation's default music.
 */
export async function playMeditation(
  meditation: Meditation,
  downloadedPath: string | null,
  options: { previewSec?: number | null; bedId?: string | null; loop?: boolean } = {},
) {
  await configureAudioSession('playback');
  const { voice: v } = ensurePlayers();
  const previewLimit = options.previewSec ?? null;
  const voiceUri = downloadedPath && !previewLimit ? mediaUri(downloadedPath) : meditationVoiceUrl(meditation.id);
  const hasVoice = voiceUri !== null;
  const bedId = options.bedId ?? meditation.bedSoundscapeId;
  beginSession(
    { kind: 'meditation', meditation, voice: hasVoice, clock: 0, startedAt: Date.now(), previewLimit },
    {
      title: meditation.title,
      subtitle: getSoundscape(bedId).title,
      duration: meditation.durationSec,
      cueMode: !hasVoice,
      loop: !!options.loop && !previewLimit,
      meditationId: meditation.id,
      previewLimit,
      bedId,
    },
  );
  startBed(bedId);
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

function endPreview() {
  if (session?.kind !== 'meditation') return;
  const id = session.meditation.id;
  stop();
  playChime();
  set({ previewEndedId: id });
}

function finishMeditation() {
  if (session?.kind !== 'meditation') return;
  const { meditation } = session;
  useProgressStore.getState().recordSessionCompleted();
  useProgressStore.getState().completeRitualStep('audio');
  const { loop, bedId } = get();
  playChime();
  if (loop) {
    // Loop (Pro): start the same session again with the same music.
    const downloaded = useAudioLibraryStore.getState().downloads[meditation.id] ?? null;
    void playMeditation(meditation, downloaded, { bedId, loop: true });
    return;
  }
  stop();
}

/** Turns looping of the current meditation on or off (Pro; the caller gates it). */
export function setMeditationLoop(on: boolean) {
  if (session?.kind !== 'meditation' || session.previewLimit !== null) return;
  set({ loop: on });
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
  stopSoundPreview();
  lastTick = Date.now();
  music?.play();
  if (session.kind === 'voice') {
    // If paused in the gap between recordings, move on to the next one.
    const rec = session.recordings[session.index];
    const end = rec?.trimEndMs ? rec.trimEndMs / 1000 : (voice?.duration ?? 0);
    if (voice && voice.isLoaded && voice.currentTime < end - 0.25) voice.play();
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
  pendingSeek = null;
  fade = 1;
  usePlaybackStore.setState({ ...IDLE_PLAYBACK });
}

export async function seekTo(seconds: number) {
  if (session?.kind !== 'meditation') return;
  const duration = get().duration ?? session.meditation.durationSec;
  const max = session.previewLimit !== null ? session.previewLimit - 1 : duration - 1;
  const target = Math.max(0, Math.min(max, seconds));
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
  changeBed(useAudioLibraryStore.getState().mixer.soundscapeId);
}

/** Swaps the music under the current session (voice or meditation) without restarting it. */
export function changeBed(soundscapeId: string) {
  if (!session) return;
  startBed(soundscapeId);
  applyVolumes();
  if (get().status === 'paused') music?.pause();
  set({ bedId: soundscapeId, ...(session.kind === 'meditation' ? { subtitle: getSoundscape(soundscapeId).title } : null) });
}

/** Clears the "preview ended" signal once the UI has shown the upsell. */
export function acknowledgePreviewEnd() {
  set({ previewEndedId: null });
}

/**
 * Lets free users audition a locked soundscape for a few seconds. Pauses any session first.
 * `soundPreview` in the playback store drives the UI; it clears itself when time is up.
 */
export async function previewSoundscape(soundscapeId: string) {
  await configureAudioSession('playback');
  pause();
  stopSoundPreview();
  if (!previewPlayer) previewPlayer = createAudioPlayer(null, { updateInterval: 1000 });
  previewPlayer.replace(getSoundscape(soundscapeId).source);
  previewPlayer.loop = true;
  previewPlayer.volume = mixerVolumes().musicVolume;
  previewPlayer.play();
  set({ soundPreview: { id: soundscapeId, endsAt: Date.now() + SOUND_PREVIEW_SECONDS * 1000 } });
  previewTimer = setTimeout(stopSoundPreview, SOUND_PREVIEW_SECONDS * 1000);
}

export function stopSoundPreview() {
  if (previewTimer) clearTimeout(previewTimer);
  previewTimer = null;
  previewPlayer?.pause();
  if (get().soundPreview) set({ soundPreview: null });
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
