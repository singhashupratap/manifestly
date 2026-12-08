import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Linking, StyleSheet, View } from 'react-native';
import {
  type RecordingOptions,
  requestRecordingPermissionsAsync,
  useAudioRecorder,
  useAudioRecorderState,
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
  const state = useAudioRecorderState(recorder, 90);
  const [levels, setLevels] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const stoppingRef = useRef(false);

  const scripts = useMemo(() => {
    const allowed = feedCategories.filter((c) => canUseCategory(tier, c).allowed);
    const pool = AFFIRMATIONS.filter((a) => (allowed.length ? allowed : ['everyday']).includes(a.category));
    return pool.map((a) => personalize(a.text, firstName));
  }, [feedCategories, tier, firstName]);
  const [scriptIndex, setScriptIndex] = useState(() => Math.floor(Math.random() * 1000));
  const script = scripts[scriptIndex % Math.max(1, scripts.length)] ?? '';

  // Waveform + safety stop at the maximum length.
  useEffect(() => {
    if (!state.isRecording) return;
    setLevels((l) => [...l.slice(-60), meteringToLevel(state.metering)]);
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
      stoppingRef.current = false;
      recorder.record();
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
      await configureAudioSession('playback').catch(() => undefined);
    }
    haptic.success();
    const uri = recorder.uri;
    if (!uri || durationMs < MIN_RECORDING_MS) {
      Alert.alert('Too short', 'Hold the moment a little longer — recordings need at least one second.');
      return;
    }
    onRecorded({ tempUri: uri, durationMs, script });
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
          <AppText variant="bodyMedium" style={styles.script}>
            “{script}”
          </AppText>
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

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 4 },
  scriptRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  script: { fontFamily: 'PlayfairDisplay_400Regular_Italic', fontSize: 18, lineHeight: 26 },
  wave: { marginVertical: spacing.lg },
  controls: { flexDirection: 'row', alignItems: 'center' },
  timer: { flex: 1, fontVariant: ['tabular-nums'] },
  recordButton: { width: 76, height: 76, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  limit: { flex: 1 },
});
