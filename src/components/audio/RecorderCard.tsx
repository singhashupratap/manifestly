import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Linking, StyleSheet, View } from 'react-native';
import {
  type RecordingOptions,
  requestRecordingPermissionsAsync,
  useAudioRecorder,
} from 'expo-audio';
import * as Device from 'expo-device';
import { Mic, Shuffle, Square } from 'lucide-react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { AppText, GlassCard, IconButton, PressableScale } from '@/components/ui';
import { radii, shadow, spacing } from '@/constants/theme';
import { AFFIRMATIONS } from '@/data/affirmations';
import { FREE_LIMITS, canAddRecording, canUseCategory, hasPro } from '@/features/gating';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useEntitlement } from '@/hooks/useEntitlement';
import { useGate } from '@/hooks/useGate';
import { formatDuration } from '@/lib/dates';
import { personalize } from '@/lib/text';
import { stop as stopPlayback } from '@/services/audioEngine';
import { configureAudioSession } from '@/services/audioSession';
import { haptic } from '@/services/haptics';
import { useAudioLibraryStore } from '@/store/useAudioLibraryStore';
import { type AudioQuality, useUserStore } from '@/store/useUserStore';
import { Waveform, meteringToLevel } from './Waveform';

const MAX_RECORDING_MS = 5 * 60_000;
const MIN_RECORDING_MS = 1000;

/**
 * Voice-tuned recording settings. A voice is mono, so all the bitrate goes to one channel.
 * On Android `voice_communication` turns on the phone's noise suppression, echo cancellation
 * and auto gain (like voice notes), which removes background hiss and keeps the level steady.
 */
function voiceRecordingOptions(quality: AudioQuality): RecordingOptions {
  const high = quality === 'high';
  const bitRate = high ? 128_000 : 64_000;
  return {
    extension: '.m4a',
    sampleRate: 44100,
    numberOfChannels: 1,
    bitRate,
    isMeteringEnabled: true,
    android: {
      outputFormat: 'mpeg4',
      audioEncoder: 'aac',
      // 48 kHz is Android's native mic rate (no resampling). The emulator's virtual mic breaks up with
      // the call-tuned source, so it records the plain mic instead.
      sampleRate: 48000,
      audioSource: Device.isDevice ? 'voice_communication' : 'mic',
    },
    ios: {
      outputFormat: 'aac ',
      audioQuality: high ? 127 : 64,
      linearPCMBitDepth: 16,
      linearPCMIsBigEndian: false,
      linearPCMIsFloat: false,
    },
    web: { mimeType: 'audio/webm', bitsPerSecond: bitRate },
  };
}

export interface RecordedTake {
  tempUri: string;
  durationMs: number;
  script: string;
  /** Mic levels (0–1) sampled across the whole take, for the review waveform. */
  levels: number[];
}

/** Level (0–1) above which we treat the mic as hearing speech. */
const VOICE_LEVEL = 0.32;
const TOO_SOFT = 0.38;
const TOO_LOUD = 0.95;

/** Reading time for a word while the user is actually speaking (ms). */
const wordMs = (w: string) => 260 + Math.min(12, w.replace(/[^\p{L}\p{N}]/gu, '').length) * 45;

/** Shrinks a long list of levels to `n` bars by taking the peak of each slice. */
export function downsample(levels: number[], n: number): number[] {
  if (levels.length <= n) return levels;
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = Math.floor((i * levels.length) / n);
    const b = Math.max(a + 1, Math.floor(((i + 1) * levels.length) / n));
    out.push(Math.max(...levels.slice(a, b)));
  }
  return out;
}

/** Tap-to-record card with a live waveform and a suggested affirmation to read aloud. */
export function RecorderCard({ onRecorded }: { onRecorded: (take: RecordedTake) => void }) {
  const { colors } = useAppTheme();
  const { tier } = useEntitlement();
  const guard = useGate();
  const quality = useUserStore((s) => s.preferences.audioQuality);
  const firstName = useUserStore((s) => s.profile.firstName);
  const feedCategories = useUserStore((s) => s.preferences.feedCategories);
  const count = useAudioLibraryStore((s) => s.recordings.length);

  const options = useMemo(() => voiceRecordingOptions(quality), [quality]);
  const recorder = useAudioRecorder(options);
  const [active, setActive] = useState(false);
  const state = useRecorderStatus(recorder, active);
  const [levels, setLevels] = useState<number[]>([]);
  const allLevels = useRef<number[]>([]);
  // Teleprompter: the word being read, advanced only while the mic hears speech.
  const [wordIndex, setWordIndex] = useState(0);
  const voicedMs = useRef(0);
  const lastSample = useRef(0);
  const [loudness, setLoudness] = useState(0);
  const [busy, setBusy] = useState(false);
  const stoppingRef = useRef(false);

  const scripts = useMemo(() => {
    const allowed = feedCategories.filter((c) => canUseCategory(tier, c).allowed);
    const pool = AFFIRMATIONS.filter((a) => (allowed.length ? allowed : ['everyday']).includes(a.category));
    return pool.map((a) => personalize(a.text, firstName));
  }, [feedCategories, tier, firstName]);
  const [scriptIndex, setScriptIndex] = useState(() => Math.floor(Math.random() * 1000));
  const script = scripts[scriptIndex % Math.max(1, scripts.length)] ?? '';
  const words = useMemo(() => script.split(/\s+/).filter(Boolean), [script]);

  // Waveform + safety stop at the maximum length.
  useEffect(() => {
    if (!state.isRecording) return;
    const level = meteringToLevel(state.metering);
    setLevels((l) => [...l.slice(-60), level]);
    allLevels.current.push(level);
    // Smoothed loudness for the meter: rises fast, falls slowly.
    setLoudness((v) => (level > v ? v + (level - v) * 0.6 : v * 0.9 + level * 0.1));
    const now = Date.now();
    const dt = lastSample.current ? Math.min(300, now - lastSample.current) : 0;
    lastSample.current = now;
    // No metering (some web browsers): advance on time alone.
    if (level >= VOICE_LEVEL || state.metering === undefined) {
      voicedMs.current += dt;
      setWordIndex((i) => {
        const word = words[i];
        if (!word || voicedMs.current < wordMs(word)) return i;
        voicedMs.current = 0;
        return i + 1;
      });
    }
    if (state.durationMillis >= MAX_RECORDING_MS) finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.durationMillis, state.isRecording]);

  const pulse = useSharedValue(1);
  const reduceMotion = useReducedMotion();
  useEffect(() => {
    if (state.isRecording && !reduceMotion) pulse.value = withRepeat(withTiming(1.12, { duration: 700 }), -1, true);
    else pulse.value = withTiming(1, { duration: 200 });
  }, [state.isRecording, reduceMotion, pulse]);
  const pulseStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));

  const start = async () => {
    if (!guard(canAddRecording(tier, count))) return;
    setBusy(true);
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Microphone access needed',
          'Allow microphone access to record affirmations in your own voice.',
          permission.canAskAgain
            ? [{ text: 'OK' }]
            : [
                { text: 'Not now', style: 'cancel' },
                { text: 'Open Settings', onPress: () => Linking.openSettings() },
              ],
        );
        return;
      }
      stopPlayback();
      await configureAudioSession('recording');
      await recorder.prepareToRecordAsync();
      setLevels([]);
      allLevels.current = [];
      setWordIndex(0);
      setLoudness(0);
      voicedMs.current = 0;
      lastSample.current = 0;
      stoppingRef.current = false;
      recorder.record();
      setActive(true);
      haptic.medium();
    } catch (e) {
      Alert.alert('Could not start recording', e instanceof Error ? e.message : 'Please try again.');
      await configureAudioSession('playback').catch(() => undefined);
    } finally {
      setBusy(false);
    }
  };

  const finish = async () => {
    if (stoppingRef.current) return;
    stoppingRef.current = true;
    const durationMs = recorder.getStatus().durationMillis;
    try {
      await recorder.stop();
    } finally {
      setActive(false);
      await configureAudioSession('playback').catch(() => undefined);
    }
    haptic.success();
    const uri = recorder.uri;
    if (!uri || durationMs < MIN_RECORDING_MS) {
      Alert.alert('Too short', 'Hold the moment a little longer — recordings need at least one second.');
      return;
    }
    onRecorded({ tempUri: uri, durationMs, script, levels: downsample(allLevels.current, 60) });
  };

  const recording = state.isRecording;
  const freeLeft = Math.max(0, FREE_LIMITS.maxRecordings - count);

  return (
    <GlassCard>
      <View style={styles.scriptRow}>
        <View style={styles.flex}>
          <AppText variant="overline" tone="primary">
            {recording ? 'Read aloud, slowly' : 'Suggested script'}
          </AppText>
          {recording ? (
            <AppText variant="bodyMedium" style={[styles.script, styles.prompt]} accessibilityLabel={script}>
              {words.map((w, i) => (
                <AppText
                  key={`${i}-${w}`}
                  variant="bodyMedium"
                  style={[
                    styles.prompt,
                    { color: i < wordIndex ? colors.text : i === wordIndex ? colors.primary : colors.textSubtle },
                    i === wordIndex ? { backgroundColor: colors.primarySoft } : null,
                  ]}
                >
                  {w}
                  {i < words.length - 1 ? ' ' : ''}
                </AppText>
              ))}
            </AppText>
          ) : (
            <AppText variant="bodyMedium" style={styles.script}>
              “{script}”
            </AppText>
          )}
          {recording ? <PaceHint done={wordIndex >= words.length} loudness={loudness} elapsedMs={state.durationMillis} /> : null}
        </View>
        {!recording ? (
          <IconButton
            icon={<Shuffle size={18} color={colors.textMuted} />}
            onPress={() => setScriptIndex((i) => i + 1)}
            accessibilityLabel="Suggest another affirmation"
            size={38}
          />
        ) : null}
      </View>

      <View style={styles.wave}>
        <Waveform levels={levels} color={recording ? colors.danger : colors.primary} />
        {recording ? <LevelMeter loudness={loudness} /> : null}
      </View>

      <View style={styles.controls}>
        <AppText variant="heading" style={styles.timer} accessibilityLiveRegion="polite">
          {formatDuration(state.durationMillis / 1000)}
        </AppText>
        <Animated.View style={pulseStyle}>
          <PressableScale
            onPress={recording ? finish : start}
            disabled={busy}
            hapticStyle="none"
            pressedScale={0.92}
            accessibilityLabel={recording ? 'Stop recording' : 'Start recording'}
            style={[styles.recordButton, { backgroundColor: recording ? colors.danger : colors.primary }, shadow(2, recording ? colors.danger : colors.primary)]}
          >
            {recording ? <Square size={26} color="#FFFFFF" fill="#FFFFFF" /> : <Mic size={30} color="#FFFFFF" />}
          </PressableScale>
        </Animated.View>
        <AppText variant="caption" tone="muted" style={styles.limit} align="right">
          {hasPro(tier) ? 'Unlimited' : `${freeLeft} of ${FREE_LIMITS.maxRecordings} free left`}
        </AppText>
      </View>
    </GlassCard>
  );
}

/** One friendly line under the teleprompter: louder / softer / keep going / done. */
function PaceHint({ done, loudness, elapsedMs }: { done: boolean; loudness: number; elapsedMs: number }) {
  const { colors } = useAppTheme();
  let text = 'Great, keep going ✨';
  let color = colors.success;
  if (done) {
    text = 'Beautiful! Tap ■ to finish, or read it again';
    color = colors.primary;
  } else if (elapsedMs > 1500 && loudness < TOO_SOFT * 0.6) {
    text = 'Start reading. The words follow your voice';
    color = colors.textMuted;
  } else if (elapsedMs > 1500 && loudness < TOO_SOFT) {
    text = 'A little louder, or hold the phone closer';
    color = colors.gold;
  } else if (loudness > TOO_LOUD) {
    text = 'A bit softer, or hold the phone further away';
    color = colors.gold;
  }
  return (
    <AppText variant="caption" color={color} accessibilityLiveRegion="polite" style={styles.hint}>
      {text}
    </AppText>
  );
}

/** Too soft · Perfect · Too loud bar with a marker for the current loudness. */
function LevelMeter({ loudness }: { loudness: number }) {
  const { colors } = useAppTheme();
  const [width, setWidth] = useState(0);
  const pos = Math.min(1, Math.max(0, loudness));
  return (
    <View style={styles.meterWrap} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={styles.meterTrack} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        <View style={[styles.meterZone, { flex: TOO_SOFT, backgroundColor: colors.danger, opacity: 0.25 }]} />
        <View style={[styles.meterZone, { flex: TOO_LOUD - TOO_SOFT, backgroundColor: colors.success, opacity: 0.35 }]} />
        <View style={[styles.meterZone, { flex: 1 - TOO_LOUD, backgroundColor: colors.danger, opacity: 0.25 }]} />
        <View style={[styles.meterMark, { backgroundColor: colors.text, left: Math.max(0, pos * width - 2) }]} />
      </View>
      <View style={styles.meterLabels}>
        <AppText variant="caption" tone="subtle">
          Too soft
        </AppText>
        <AppText variant="caption" tone="subtle">
          Perfect
        </AppText>
        <AppText variant="caption" tone="subtle">
          Too loud
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 4 },
  scriptRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  script: { fontFamily: 'PlayfairDisplay_400Regular_Italic', fontSize: 18, lineHeight: 26 },
  wave: { marginVertical: spacing.lg, gap: spacing.sm },
  prompt: { fontFamily: 'PlayfairDisplay_400Regular', fontSize: 20, lineHeight: 30, borderRadius: 6 },
  hint: { marginTop: 2 },
  meterWrap: { gap: 4 },
  meterTrack: { flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'visible' },
  meterZone: { height: 8 },
  meterMark: { position: 'absolute', top: -4, width: 4, height: 16, borderRadius: 2 },
  meterLabels: { flexDirection: 'row', justifyContent: 'space-between' },
  controls: { flexDirection: 'row', alignItems: 'center' },
  timer: { flex: 1, fontVariant: ['tabular-nums'] },
  recordButton: { width: 76, height: 76, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  limit: { flex: 1 },
});

/**
 * Recorder status, polled only while `active` (recording). expo-audio's
 * useAudioRecorderState polls the native recorder forever — ~11 bridge calls a
 * second for as long as the Audio tab stays mounted, even when idle.
 */
function useRecorderStatus(recorder: ReturnType<typeof useAudioRecorder>, active: boolean) {
  const [status, setStatus] = useState(() => recorder.getStatus());
  useEffect(() => {
    setStatus(recorder.getStatus());
    if (!active) return;
    const t = setInterval(() => setStatus(recorder.getStatus()), 90);
    return () => clearInterval(t);
  }, [recorder, active]);
  return status;
}
