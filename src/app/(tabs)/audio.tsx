import { CoachTarget, CoachTour, type CoachStep } from '@/components/tour/CoachTour';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { File } from 'expo-file-system';
import { Mic } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenBackdrop } from '@/components/backgrounds/ScreenBackdrop';
import { MeditationLibrary } from '@/components/audio/MeditationLibrary';
import { MixerCard } from '@/components/audio/MixerCard';
import { RecorderCard, type RecordedTake } from '@/components/audio/RecorderCard';
import { RecordingRow } from '@/components/audio/RecordingRow';
import { RepeatSheet } from '@/components/audio/RepeatSheet';
import { ReviewTakeSheet, type SavedTake } from '@/components/audio/ReviewTakeSheet';
import { TodayVoiceCard, VoiceStreakToast, todaysRecording } from '@/components/audio/TodayVoiceCard';
import { SaveRecordingSheet } from '@/components/audio/SaveRecordingSheet';
import { SleepLoopCard } from '@/components/audio/SleepLoopCard';
import { useTabBarSpace } from '@/components/navigation/TabBar';
import { AppText, GlassCard, SegmentedControl } from '@/components/ui';
import { spacing } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useGate } from '@/hooks/useGate';
import { useEntitlement } from '@/hooks/useEntitlement';
import { canRepeatRecording, hasPro } from '@/features/gating';
import { createId } from '@/lib/id';
import * as engine from '@/services/audioEngine';
import { haptic } from '@/services/haptics';
import { deleteMedia, persistFile } from '@/services/mediaFiles';
import { useAudioLibraryStore } from '@/store/useAudioLibraryStore';
import { usePlaybackStore } from '@/store/usePlaybackStore';
import { currentVoiceStreak, useVoiceStreakStore } from '@/store/useVoiceStreakStore';
import type { VoiceRecording } from '@/types';

type Tab = 'voice' | 'guided';

const TABS: { value: Tab; label: string }[] = [
  { value: 'voice', label: 'My Voice' },
  { value: 'guided', label: 'Guided Meditations' },
];

function discardTemp(uri: string) {
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // Temp recordings are cleaned by the OS eventually.
  }
}

/** Screen 7 — Audio Studio: record affirmations in your own voice, mix soundscapes, guided meditations. */
export default function AudioScreen() {
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const { colors } = useAppTheme();
  const guard = useGate();
  const { tier } = useEntitlement();
  const [repeatFor, setRepeatFor] = useState<VoiceRecording | null>(null);
  const [tab, setTab] = useState<Tab>('voice');

  const recordings = useAudioLibraryStore((s) => s.recordings);
  const playingRecordingId = usePlaybackStore((s) => (s.kind === 'voice' ? s.recordingId : null));
  const status = usePlaybackStore((s) => s.status);
  const streak = useVoiceStreakStore((s) => currentVoiceStreak(s.days));
  const todays = todaysRecording(recordings);

  const [pendingTake, setPendingTake] = useState<RecordedTake | null>(null);
  const [renaming, setRenaming] = useState<VoiceRecording | null>(null);
  const [saving, setSaving] = useState(false);

  const saveTake = async ({ title, mood, trimStartMs, trimEndMs }: SavedTake) => {
    if (!pendingTake) return;
    setSaving(true);
    const id = createId();
    let path: string | null = null;
    try {
      path = await persistFile(pendingTake.tempUri, 'recordings', id, '.m4a');
      const gate = useAudioLibraryStore.getState().addRecording({
        id,
        title: title.trim() || 'My affirmations',
        uri: path,
        durationMs: pendingTake.durationMs,
        createdAt: new Date().toISOString(),
        script: pendingTake.script,
        mood,
        trimStartMs,
        trimEndMs,
        waveform: pendingTake.levels.length ? pendingTake.levels : undefined,
      });
      if (!guard(gate)) {
        deleteMedia(path);
      } else {
        haptic.success();
      }
      setPendingTake(null);
    } catch {
      if (path) deleteMedia(path);
      Alert.alert('Could not save', 'Something went wrong saving your recording. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const discardTake = () => {
    if (pendingTake) discardTemp(pendingTake.tempUri);
    setPendingTake(null);
  };

  const togglePlay = (rec: VoiceRecording) => {
    if (playingRecordingId === rec.id) {
      engine.togglePlayPause();
      return;
    }
    // Repeats are Pro: after a downgrade a saved repeat quietly plays once.
    const repeat = canRepeatRecording(tier, rec.repeat ?? 1).allowed ? (rec.repeat ?? 1) : 1;
    void engine.playVoiceSession([rec], { loop: repeat === 0, title: rec.title, repeat });
  };

  const chooseRepeat = (n: number) => {
    if (!repeatFor) return;
    if (!canRepeatRecording(tier, n).allowed) {
      setRepeatFor(null);
      guard(canRepeatRecording(tier, n));
      return;
    }
    useAudioLibraryStore.getState().setRecordingRepeat(repeatFor.id, n);
    haptic.selection();
    setRepeatFor(null);
  };

  const confirmDelete = (rec: VoiceRecording) => {
    Alert.alert('Delete recording?', `"${rec.title}" will be permanently removed.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          if (playingRecordingId === rec.id) engine.stop();
          const removed = useAudioLibraryStore.getState().removeRecording(rec.id);
          deleteMedia(removed?.uri);
          haptic.light();
        },
      },
    ]);
  };

  const openMore = (rec: VoiceRecording) => {
    Alert.alert(rec.title, undefined, [
      { text: 'Rename', onPress: () => setRenaming(rec) },
      { text: 'Delete', style: 'destructive', onPress: () => confirmDelete(rec) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingTop: insets.top + spacing.sm }]}>
      <ScreenBackdrop />
      <View style={styles.header}>
        <View style={styles.flex}>
          <AppText variant="title" accessibilityRole="header">
            Audio Studio
          </AppText>
          <AppText variant="caption" tone="muted">
            Hear your intentions. Feel them land.
          </AppText>
        </View>
        {streak > 0 ? (
          <View style={[styles.streakPill, { backgroundColor: colors.surface, borderColor: colors.border }]} accessibilityLabel={`Voice streak: ${streak} days`}>
            <AppText variant="label">🔥 {streak}</AppText>
          </View>
        ) : null}
      </View>
      <View style={styles.segment}>
        <CoachTarget id="audio.tabs">
          <SegmentedControl options={TABS} value={tab} onChange={setTab} />
        </CoachTarget>
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: tabSpace + spacing.lg }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {tab === 'voice' ? (
          <>
            {todays ? (
              <TodayVoiceCard
                recording={todays}
                playing={playingRecordingId === todays.id && status === 'playing'}
                onPlay={() => togglePlay(todays)}
              />
            ) : null}
            <CoachTarget id="audio.record">
              <RecorderCard onRecorded={setPendingTake} />
            </CoachTarget>

            <View style={styles.section}>
              <AppText variant="overline" tone="subtle">
                Your recordings
              </AppText>
              {recordings.length === 0 ? (
                <GlassCard>
                  <View style={styles.empty}>
                    <Mic size={22} color={colors.textMuted} />
                    <AppText variant="body" tone="muted" align="center">
                      Record an affirmation in your own voice. Your subconscious trusts it most.
                    </AppText>
                  </View>
                </GlassCard>
              ) : (
                recordings.map((rec) => (
                  <RecordingRow
                    key={rec.id}
                    recording={rec}
                    active={playingRecordingId === rec.id}
                    playing={playingRecordingId === rec.id && status === 'playing'}
                    onTogglePlay={() => togglePlay(rec)}
                    onMore={() => openMore(rec)}
                    onRepeat={() => setRepeatFor(rec)}
                    repeatLocked={!hasPro(tier)}
                  />
                ))
              )}
            </View>
            <CoachTarget id="audio.mixer">
              <MixerCard />
            </CoachTarget>
            <SleepLoopCard
              recordingCount={recordings.length}
              onPlayLoop={() => void engine.playVoiceSession(recordings, { loop: true, title: 'Affirmation loop' })}
            />
          </>
        ) : (
          <MeditationLibrary />
        )}
      </ScrollView>

      <RepeatSheet recording={repeatFor} tier={tier} onClose={() => setRepeatFor(null)} onChoose={chooseRepeat} />
      <CoachTour id="audio" steps={AUDIO_TOUR} enabled={tab === 'voice' && pendingTake === null} />
      <ReviewTakeSheet
        take={pendingTake}
        busy={saving}
        onSave={saveTake}
        onReRecord={discardTake}
        onDiscard={() =>
          Alert.alert('Discard this take?', 'Your recording will not be saved.', [
            { text: 'Keep', style: 'cancel' },
            { text: 'Discard', style: 'destructive', onPress: discardTake },
          ])
        }
      />
      <VoiceStreakToast bottom={tabSpace + spacing.sm} />
      <SaveRecordingSheet
        visible={renaming !== null}
        mode="rename"
        initialTitle={renaming?.title ?? ''}
        onSave={(title) => {
          if (renaming) useAudioLibraryStore.getState().renameRecording(renaming.id, title);
          setRenaming(null);
        }}
        onDiscard={() => setRenaming(null)}
      />
    </View>
  );
}

const AUDIO_TOUR: CoachStep[] = [
  {
    target: 'audio.tabs',
    title: 'Two studios in one',
    body: 'My Voice: record affirmations in your own voice.\nGuided Meditations: calm sessions for morning, sleep, money and more.',
  },
  {
    target: 'audio.record',
    title: 'Record in your own voice 🎙️',
    body: 'Tap the mic and read the suggested script out loud. 🔀 gives you a new script. Your mind trusts your own voice the most.',
  },
  {
    target: 'audio.mixer',
    title: 'Music under your voice',
    body: 'Pick a background sound and set the voice and music volume. Then play your recordings any time, even as you fall asleep.',
  },
];

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1, gap: 2 },
  streakPill: { paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  segment: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.sm },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, gap: spacing.lg },
  section: { gap: spacing.sm },
  empty: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm },
});
