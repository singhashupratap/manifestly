import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Crown, Mic, Music2, Pause, Play, Scissors } from 'lucide-react-native';
import { AppText, BottomSheet, Button, Chip, PressableScale, TextField } from '@/components/ui';
import { radii, spacing } from '@/constants/theme';
import { MOODS } from '@/data/recordingMoods';
import { SOUNDSCAPES } from '@/data/soundscapes';
import { canUseSoundscape } from '@/features/gating';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useEntitlement } from '@/hooks/useEntitlement';
import { useGate } from '@/hooks/useGate';
import { formatDuration } from '@/lib/dates';
import * as engine from '@/services/audioEngine';
import { useAudioLibraryStore } from '@/store/useAudioLibraryStore';
import { usePlaybackStore } from '@/store/usePlaybackStore';
import type { RecordingMood, VoiceRecording } from '@/types';
import { VolumeRow } from './MixerCard';
import type { RecordedTake } from './RecorderCard';

export const PREVIEW_RECORDING_ID = 'preview-take';
const MIN_KEEP_MS = 1000;
const HANDLE = 16;

export interface SavedTake {
  title: string;
  mood?: RecordingMood;
  trimStartMs?: number;
  trimEndMs?: number;
}

/** After recording: listen back, trim the silent ends, try music under it, tag a mood, then save. */
export function ReviewTakeSheet({
  take,
  busy,
  onSave,
  onReRecord,
  onDiscard,
}: {
  take: RecordedTake | null;
  busy: boolean;
  onSave: (saved: SavedTake) => void;
  onReRecord: () => void;
  onDiscard: () => void;
}) {
  const { colors } = useAppTheme();
  const { tier } = useEntitlement();
  const guard = useGate();
  const mixer = useAudioLibraryStore((s) => s.mixer);
  const previewing = usePlaybackStore((s) => s.recordingId === PREVIEW_RECORDING_ID && s.status === 'playing');
  const previewPos = usePlaybackStore((s) => (s.recordingId === PREVIEW_RECORDING_ID ? s.position : null));

  const [title, setTitle] = useState('My affirmations');
  const [mood, setMood] = useState<RecordingMood | undefined>(undefined);
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(1);
  const duration = take?.durationMs ?? 1;

  useEffect(() => {
    if (!take) return;
    setTitle('My affirmations');
    setMood(undefined);
    setStart(0);
    setEnd(1);
  }, [take]);

  const stopPreview = () => {
    if (usePlaybackStore.getState().recordingId === PREVIEW_RECORDING_ID) engine.stop();
  };
  // Leaving the sheet always stops the preview.
  useEffect(() => {
    if (!take) stopPreview();
  }, [take]);

  const trimStartMs = Math.round(start * duration);
  const trimEndMs = Math.round(end * duration);

  const togglePreview = () => {
    if (!take) return;
    if (previewing) {
      engine.pause();
      return;
    }
    const rec: VoiceRecording = {
      id: PREVIEW_RECORDING_ID,
      title: title.trim() || 'Your take',
      uri: take.tempUri,
      durationMs: take.durationMs,
      createdAt: new Date().toISOString(),
      script: take.script,
      trimStartMs: start > 0 ? trimStartMs : undefined,
      trimEndMs: end < 1 ? trimEndMs : undefined,
    };
    void engine.playVoiceSession([rec], { loop: false, title: 'Preview' });
  };

  const chooseMusic = (id: string) => {
    const s = SOUNDSCAPES.find((x) => x.id === id);
    if (!s || !guard(canUseSoundscape(tier, s))) return;
    if (!guard(useAudioLibraryStore.getState().setSoundscape(id))) return;
    if (usePlaybackStore.getState().recordingId === PREVIEW_RECORDING_ID) engine.refreshSoundscape();
  };
  const setVolume = (key: 'voiceVolume' | 'musicVolume', value: number) => {
    useAudioLibraryStore.getState().setVolumes({ [key]: value });
    engine.refreshVolumes();
  };

  const save = () => {
    stopPreview();
    onSave({
      title: title.trim() || 'My affirmations',
      mood,
      trimStartMs: start > 0 ? trimStartMs : undefined,
      trimEndMs: end < 1 ? trimEndMs : undefined,
    });
  };

  const playhead = previewPos !== null ? Math.min(1, (trimStartMs + previewPos * 1000) / duration) : null;

  return (
    <BottomSheet visible={take !== null} onClose={onDiscard} title="Your take" subtitle="Listen back, trim the ends, then save.">
      <ScrollView style={styles.scroll} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.cardHead}>
            <Scissors size={14} color={colors.primary} />
            <AppText variant="overline" tone="primary">
              Drag the ends to trim
            </AppText>
          </View>
          <TrimWave
            levels={take?.levels ?? []}
            start={start}
            end={end}
            minGap={Math.min(0.9, MIN_KEEP_MS / duration)}
            playhead={playhead}
            onChange={(s, e) => {
              setStart(s);
              setEnd(e);
              stopPreview();
            }}
          />
          <View style={styles.timesRow}>
            <AppText variant="caption" tone="muted">
              {formatDuration(trimStartMs / 1000)}
            </AppText>
            <PressableScale
              onPress={togglePreview}
              accessibilityLabel={previewing ? 'Pause preview' : 'Play preview'}
              style={[styles.previewBtn, { backgroundColor: colors.primary }]}
            >
              {previewing ? <Pause size={18} color="#FFFFFF" fill="#FFFFFF" /> : <Play size={18} color="#FFFFFF" fill="#FFFFFF" />}
              <AppText variant="label" color="#FFFFFF">
                {formatDuration((trimEndMs - trimStartMs) / 1000)}
              </AppText>
            </PressableScale>
            <AppText variant="caption" tone="muted">
              {formatDuration(trimEndMs / 1000)}
            </AppText>
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <AppText variant="overline" tone="primary">
            Music under your voice
          </AppText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {SOUNDSCAPES.map((s) => (
              <Chip
                key={s.id}
                label={s.title}
                selected={mixer.soundscapeId === s.id}
                onPress={() => chooseMusic(s.id)}
                trailing={canUseSoundscape(tier, s).allowed ? undefined : <Crown size={13} color={colors.gold} />}
              />
            ))}
          </ScrollView>
          <VolumeRow icon={<Mic size={18} color={colors.textMuted} />} label="Voice" value={mixer.voiceVolume} onChange={(v) => setVolume('voiceVolume', v)} />
          <VolumeRow icon={<Music2 size={18} color={colors.textMuted} />} label="Music" value={mixer.musicVolume} onChange={(v) => setVolume('musicVolume', v)} />
        </View>

        <TextField value={title} onChangeText={setTitle} placeholder="Name it, e.g. Morning abundance" maxLength={48} returnKeyType="done" accessibilityLabel="Recording name" />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {MOODS.map((m) => (
            <Chip key={m.id} label={m.label} emoji={m.emoji} selected={mood === m.id} onPress={() => setMood(mood === m.id ? undefined : m.id)} />
          ))}
        </ScrollView>
      </ScrollView>
      <View style={styles.actions}>
        <Button
          title="Re-record"
          variant="secondary"
          size="md"
          style={styles.flex}
          disabled={busy}
          onPress={() => {
            stopPreview();
            onReRecord();
          }}
        />
        <Button title="Save ✓" size="md" style={styles.flex} loading={busy} onPress={save} />
      </View>
    </BottomSheet>
  );
}

/** Static waveform of the take with two draggable trim handles and a playhead. */
function TrimWave({
  levels,
  start,
  end,
  minGap,
  playhead,
  onChange,
}: {
  levels: number[];
  start: number;
  end: number;
  minGap: number;
  playhead: number | null;
  onChange: (start: number, end: number) => void;
}) {
  const { colors } = useAppTheme();
  const bars = useMemo(() => (levels.length >= 8 ? levels : Array.from({ length: 48 }, (_, i) => 0.25 + 0.2 * Math.abs(Math.sin(i * 0.7)))), [levels]);
  const width = useSharedValue(1);
  const from = useSharedValue(0);
  const s = useSharedValue(start);
  const e = useSharedValue(end);
  s.value = start;
  e.value = end;

  const handleGesture = (which: 'start' | 'end') =>
    Gesture.Pan()
      .hitSlop({ horizontal: 16, vertical: 12 })
      .onBegin(() => {
        from.value = which === 'start' ? s.value : e.value;
      })
      .onUpdate((ev) => {
        const v = from.value + ev.translationX / Math.max(1, width.value);
        if (which === 'start') scheduleOnRN(onChange, Math.max(0, Math.min(v, e.value - minGap)), e.value);
        else scheduleOnRN(onChange, s.value, Math.min(1, Math.max(v, s.value + minGap)));
      });

  const H = 84;
  return (
    <View style={[styles.wave, { height: H }]} onLayout={(ev) => (width.value = ev.nativeEvent.layout.width)}>
      <View style={styles.bars} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {bars.map((l, i) => {
          const x = (i + 0.5) / bars.length;
          const kept = x >= start && x <= end;
          return <View key={i} style={[styles.bar, { height: Math.max(4, l * H * 0.9), backgroundColor: kept ? colors.primary : colors.border }]} />;
        })}
      </View>
      <View style={[styles.shade, { left: 0, width: `${start * 100}%`, backgroundColor: colors.surface }]} pointerEvents="none" />
      <View style={[styles.shade, { right: 0, width: `${(1 - end) * 100}%`, backgroundColor: colors.surface }]} pointerEvents="none" />
      {playhead !== null ? <View style={[styles.playhead, { left: `${playhead * 100}%`, backgroundColor: colors.danger }]} pointerEvents="none" /> : null}
      <GestureDetector gesture={handleGesture('start')}>
        <View
          style={[styles.handle, { left: `${start * 100}%`, marginLeft: -HANDLE / 2, backgroundColor: colors.text }]}
          accessibilityRole="adjustable"
          accessibilityLabel="Trim start"
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(a) => onChange(Math.max(0, Math.min(end - minGap, start + (a.nativeEvent.actionName === 'increment' ? 0.05 : -0.05))), end)}
        >
          <View style={styles.grip} />
        </View>
      </GestureDetector>
      <GestureDetector gesture={handleGesture('end')}>
        <View
          style={[styles.handle, { left: `${end * 100}%`, marginLeft: -HANDLE / 2, backgroundColor: colors.text }]}
          accessibilityRole="adjustable"
          accessibilityLabel="Trim end"
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(a) => onChange(start, Math.min(1, Math.max(start + minGap, end + (a.nativeEvent.actionName === 'increment' ? 0.05 : -0.05))))}
        >
          <View style={styles.grip} />
        </View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  body: { gap: spacing.md, paddingBottom: spacing.xs },
  card: { borderRadius: radii.xl, borderWidth: 1, padding: spacing.md, gap: spacing.sm },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  wave: { position: 'relative', justifyContent: 'center', marginVertical: spacing.xs },
  bars: { flexDirection: 'row', alignItems: 'center', gap: 2, height: '100%' },
  bar: { flex: 1, borderRadius: 2 },
  shade: { position: 'absolute', top: 0, bottom: 0, opacity: 0.55 },
  playhead: { position: 'absolute', top: -4, bottom: -4, width: 2, borderRadius: 1 },
  handle: { position: 'absolute', top: -6, bottom: -6, width: HANDLE, borderRadius: HANDLE / 2, alignItems: 'center', justifyContent: 'center' },
  grip: { width: 2, height: 22, borderRadius: 1, backgroundColor: '#FFFFFF' },
  timesRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  previewBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.md, paddingVertical: spacing.xs + 2, borderRadius: radii.pill },
  chips: { gap: spacing.xs },
  actions: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
});
