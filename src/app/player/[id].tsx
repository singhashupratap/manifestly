import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import Slider from '@react-native-community/slider';
import { ChevronDown, CircleCheck, Crown, Download, Lock, Music2, Pause, Play, Repeat, RotateCcw, RotateCw } from 'lucide-react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Button, IconButton, PressableScale } from '@/components/ui';
import { spacing } from '@/constants/theme';
import { MEDITATION_CATEGORIES, getMeditation } from '@/data/meditations';
import { SOUNDSCAPES, getSoundscape } from '@/data/soundscapes';
import { canChangeMeditationMusic, canDownloadMeditation, canLoopMeditation, hasPro, meditationPreviewSeconds } from '@/features/gating';
import { useEntitlement } from '@/hooks/useEntitlement';
import { openPaywall, useGate } from '@/hooks/useGate';
import { formatDuration } from '@/lib/dates';
import { personalize } from '@/lib/text';
import { useUserStore } from '@/store/useUserStore';
import * as engine from '@/services/audioEngine';
import { haptic } from '@/services/haptics';
import { deleteMedia, downloadMeditation, meditationVoiceUrl } from '@/services/mediaFiles';
import { useAudioLibraryStore } from '@/store/useAudioLibraryStore';
import { usePlaybackStore } from '@/store/usePlaybackStore';

const SKIP_SECONDS = 15;

/** Full-screen meditation player with scrubber, ±15s skip, background playback and offline download. */
export default function PlayerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const meditation = getMeditation(id ?? '');
  const insets = useSafeAreaInsets();
  const { tier } = useEntitlement();
  const guard = useGate();

  const isThis = usePlaybackStore((s) => s.meditationId === meditation?.id);
  const status = usePlaybackStore((s) => (s.meditationId === meditation?.id ? s.status : 'idle'));
  const position = usePlaybackStore((s) => (s.meditationId === meditation?.id ? s.position : 0));
  const cueMode = usePlaybackStore((s) => s.cueMode);
  const playingBed = usePlaybackStore((s) => (s.meditationId === meditation?.id ? s.bedId : null));
  const previewEnded = usePlaybackStore((s) => s.previewEndedId !== null && s.previewEndedId === meditation?.id);
  const looping = usePlaybackStore((s) => s.meditationId === meditation?.id && s.loop);
  const firstName = useUserStore((s) => s.profile.firstName);
  const downloadedPath = useAudioLibraryStore((s) => (meditation ? s.downloads[meditation.id] ?? null : null));

  const [scrub, setScrub] = useState<number | null>(null);
  const [completed, setCompleted] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [showMusic, setShowMusic] = useState(false);
  const [chosenBed, setChosenBed] = useState<string | null>(null);
  const previewSec = meditation ? meditationPreviewSeconds(tier, meditation, engine.MEDITATION_PREVIEW_SECONDS) : null;
  const bedId = playingBed ?? chosenBed ?? meditation?.bedSoundscapeId ?? null;
  const lastPosition = useRef(0);
  const wasThis = useRef(false);

  // Start this session on open unless it's already the one playing. Free users get a preview of Pro sessions.
  useEffect(() => {
    if (!meditation) return;
    engine.acknowledgePreviewEnd();
    if (usePlaybackStore.getState().meditationId !== meditation.id) {
      void engine.playMeditation(meditation, useAudioLibraryStore.getState().downloads[meditation.id] ?? null, { previewSec });
    }
    // Only on open: replays are explicit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meditation?.id]);

  // Preview ran out: show the upsell once (the "preview ended" card stays behind it).
  const upsellShown = useRef(false);
  useEffect(() => {
    if (!previewEnded || upsellShown.current) return;
    upsellShown.current = true;
    haptic.warning();
    openPaywall('meditationPreview');
  }, [previewEnded]);

  // Upgraded on the paywall: the preview limit no longer applies.
  useEffect(() => {
    if (previewSec === null && previewEnded) engine.acknowledgePreviewEnd();
  }, [previewSec, previewEnded]);

  // Detect natural completion (engine resets to idle right at the end).
  useEffect(() => {
    if (!meditation) return;
    if (isThis) {
      wasThis.current = true;
      lastPosition.current = position;
    } else if (wasThis.current) {
      wasThis.current = false;
      if (lastPosition.current >= meditation.durationSec - 2) {
        setCompleted(true);
        haptic.success();
      }
    }
  }, [isThis, position, meditation]);

  if (!meditation) {
    return (
      <View style={[styles.center, { backgroundColor: '#1B1530' }]}>
        <AppText variant="heading" color="#FFFFFF">
          Session not found
        </AppText>
        <Button title="Close" variant="ghost" onPress={() => router.back()} />
      </View>
    );
  }

  const category = MEDITATION_CATEGORIES.find((c) => c.id === meditation.category)!;
  const dark = category.id === 'sleep';
  const fg = dark ? '#FFFFFF' : '#241A2C';
  const fgMuted = dark ? 'rgba(255,255,255,0.72)' : 'rgba(36,26,44,0.7)';
  const duration = meditation.durationSec;
  const shown = scrub ?? position;
  const cue = engine.currentCue(meditation, shown);
  const hasRemoteTrack = meditationVoiceUrl(meditation.id) !== null;

  const togglePlay = () => {
    if (previewEnded && previewSec !== null) {
      openPaywall('meditationPreview');
      return;
    }
    if (!isThis) {
      setCompleted(false);
      void engine.playMeditation(meditation, downloadedPath, { previewSec, bedId });
      return;
    }
    engine.togglePlayPause();
  };

  const pickMusic = (id: string) => {
    if (!guard(canChangeMeditationMusic(tier))) return;
    setChosenBed(id);
    if (isThis) engine.changeBed(id);
  };

  const toggleDownload = async () => {
    if (!guard(canDownloadMeditation(tier))) return;
    if (downloadedPath) {
      const removed = useAudioLibraryStore.getState().removeDownload(meditation.id);
      deleteMedia(removed);
      haptic.light();
      return;
    }
    setDownloading(true);
    try {
      const path = await downloadMeditation(meditation.id);
      const gate = useAudioLibraryStore.getState().setDownload(meditation.id, path);
      if (!guard(gate)) deleteMedia(path);
      else haptic.success();
    } catch {
      haptic.warning();
    } finally {
      setDownloading(false);
    }
  };

  const playing = status === 'playing';
  const loading = status === 'loading';

  return (
    <LinearGradient colors={category.gradient} style={[styles.root, { paddingTop: insets.top + spacing.sm, paddingBottom: insets.bottom + spacing.lg }]}>
      <View style={styles.topBar}>
        <IconButton icon={<ChevronDown size={24} color={fg} />} variant="glass" onPress={() => router.back()} accessibilityLabel="Close player" />
        <AppText variant="overline" color={fgMuted}>
          {category.title}
        </AppText>
        {hasRemoteTrack ? (
          <IconButton
            icon={
              downloading ? (
                <ActivityIndicator color={fg} />
              ) : downloadedPath ? (
                <CircleCheck size={22} color={fg} />
              ) : (
                <Download size={22} color={fg} />
              )
            }
            variant="glass"
            onPress={toggleDownload}
            disabled={downloading}
            accessibilityLabel={downloadedPath ? 'Remove offline download' : 'Download for offline'}
          />
        ) : (
          <View style={styles.spacer} />
        )}
      </View>

      <View style={styles.middle}>
        <AppText variant="display" color={fg} align="center" accessibilityRole="header">
          {meditation.title}
        </AppText>
        <AppText variant="body" color={fgMuted} align="center">
          {meditation.description}
        </AppText>

        {previewSec !== null ? (
          <PressableScale
            onPress={() => openPaywall('meditationPreview')}
            accessibilityRole="button"
            accessibilityLabel="Free preview. Unlock the full session"
            style={[styles.previewPill, { backgroundColor: dark ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.55)' }]}
          >
            <Crown size={14} color={fg} />
            <AppText variant="label" color={fg}>
              {previewEnded ? 'Preview ended · Unlock full session' : `Free ${Math.round(previewSec / 60)}-min preview · Unlock full session`}
            </AppText>
          </PressableScale>
        ) : null}

        <View style={styles.cueBox} accessibilityLiveRegion="polite">
          {previewEnded && previewSec !== null ? (
            <Animated.View entering={FadeIn.duration(600)} style={styles.cueInner}>
              <Lock size={32} color={fg} />
              <AppText variant="heading" color={fg} align="center">
                Enjoying it? The rest of this {Math.round(duration / 60)}-minute session is waiting for you.
              </AppText>
              <Button title="Unlock full session" onPress={() => openPaywall('meditationPreview')} />
            </Animated.View>
          ) : completed ? (
            <Animated.View entering={FadeIn.duration(600)} style={styles.cueInner}>
              <CircleCheck size={36} color={fg} />
              <AppText variant="heading" color={fg} align="center">
                Session complete. Carry this feeling with you.
              </AppText>
            </Animated.View>
          ) : cueMode || !hasRemoteTrack ? (
            cue ? (
              <Animated.View key={cue.at} entering={FadeIn.duration(900)} exiting={FadeOut.duration(400)} style={styles.cueInner}>
                <AppText variant="affirmationSerif" color={fg} align="center">
                  {personalize(cue.text, firstName)}
                </AppText>
              </Animated.View>
            ) : null
          ) : null}
        </View>
      </View>

      <View style={styles.musicWrap}>
        <View style={styles.pillRow}>
          <PressableScale
            onPress={() => setShowMusic((v) => !v)}
            accessibilityRole="button"
            accessibilityState={{ expanded: showMusic }}
            accessibilityLabel={`Music: ${bedId ? getSoundscape(bedId).title : ''}. Change music`}
            style={[styles.musicPill, { backgroundColor: dark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.5)' }]}
          >
            <Music2 size={16} color={fg} />
            <AppText variant="label" color={fg}>
              {bedId ? getSoundscape(bedId).title : 'Music'}
            </AppText>
            {previewSec !== null || !canChangeMeditationMusic(tier).allowed ? <Crown size={14} color={fg} /> : null}
          </PressableScale>
          <PressableScale
            onPress={() => {
              if (!guard(canLoopMeditation(tier))) return;
              if (!isThis || previewSec !== null) return;
              haptic.selection();
              engine.setMeditationLoop(!looping);
            }}
            accessibilityRole="switch"
            accessibilityState={{ checked: looping }}
            accessibilityLabel={`Loop this session: ${looping ? 'on' : 'off'}`}
            style={[styles.musicPill, { backgroundColor: looping ? fg : dark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.5)' }]}
          >
            <Repeat size={16} color={looping ? (dark ? '#241A2C' : '#FFFFFF') : fg} />
            <AppText variant="label" color={looping ? (dark ? '#241A2C' : '#FFFFFF') : fg}>
              {looping ? 'Loop on' : 'Loop'}
            </AppText>
            {hasPro(tier) ? null : <Crown size={14} color={fg} />}
          </PressableScale>
        </View>
        {showMusic ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.musicList} style={styles.musicScroll}>
            {SOUNDSCAPES.map((sc) => {
              const selected = sc.id === bedId;
              return (
                <PressableScale
                  key={sc.id}
                  onPress={() => pickMusic(sc.id)}
                  hapticStyle="selection"
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={sc.title}
                  style={[
                    styles.musicChip,
                    { borderColor: selected ? fg : 'transparent', backgroundColor: dark ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.45)' },
                  ]}
                >
                  <AppText variant="label" color={fg}>
                    {sc.title}
                  </AppText>
                </PressableScale>
              );
            })}
          </ScrollView>
        ) : null}
      </View>

      <View style={styles.controls}>
        <Slider
          style={styles.slider}
          minimumValue={0}
          maximumValue={duration}
          value={shown}
          onSlidingStart={() => setScrub(position)}
          onValueChange={(v) => setScrub(v)}
          onSlidingComplete={(v) => {
            setScrub(null);
            if (isThis) void engine.seekTo(v);
          }}
          minimumTrackTintColor={fg}
          maximumTrackTintColor={dark ? 'rgba(255,255,255,0.3)' : 'rgba(36,26,44,0.2)'}
          thumbTintColor={fg}
          disabled={!isThis}
          accessibilityLabel="Playback position"
        />
        <View style={styles.times}>
          <AppText variant="caption" color={fgMuted}>
            {formatDuration(shown)}
          </AppText>
          <AppText variant="caption" color={fgMuted}>
            -{formatDuration(Math.max(0, duration - shown))}
          </AppText>
        </View>

        <View style={styles.buttons}>
          <IconButton
            icon={<RotateCcw size={26} color={fg} />}
            variant="plain"
            size={56}
            onPress={() => void engine.seekBy(-SKIP_SECONDS)}
            disabled={!isThis}
            accessibilityLabel="Back 15 seconds"
          />
          <PressableScale
            onPress={togglePlay}
            accessibilityRole="button"
            accessibilityLabel={playing ? 'Pause' : 'Play'}
            style={[styles.play, { backgroundColor: fg }]}
          >
            {loading ? (
              <ActivityIndicator color={dark ? '#241A2C' : '#FFFFFF'} />
            ) : playing ? (
              <Pause size={32} color={dark ? '#241A2C' : '#FFFFFF'} fill={dark ? '#241A2C' : '#FFFFFF'} />
            ) : (
              <Play size={32} color={dark ? '#241A2C' : '#FFFFFF'} fill={dark ? '#241A2C' : '#FFFFFF'} style={styles.playIcon} />
            )}
          </PressableScale>
          <IconButton
            icon={<RotateCw size={26} color={fg} />}
            variant="plain"
            size={56}
            onPress={() => void engine.seekBy(SKIP_SECONDS)}
            disabled={!isThis}
            accessibilityLabel="Forward 15 seconds"
          />
        </View>

        <AppText variant="caption" color={fgMuted} align="center">
          {downloadedPath ? 'Downloaded · plays offline' : hasRemoteTrack ? 'Keeps playing with your screen locked' : 'Available offline · keeps playing with your screen locked'}
        </AppText>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: spacing.lg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  spacer: { width: 44 },
  middle: { flex: 1, justifyContent: 'center', gap: spacing.md },
  cueBox: { minHeight: 160, justifyContent: 'center', marginTop: spacing.xl },
  cueInner: { alignItems: 'center', gap: spacing.md },
  controls: { gap: spacing.sm },
  previewPill: { flexDirection: 'row', alignItems: 'center', alignSelf: 'center', gap: spacing.xs, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: 999 },
  pillRow: { flexDirection: 'row', gap: spacing.sm, justifyContent: 'center' },
  musicWrap: { alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
  musicPill: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.md, paddingVertical: spacing.xs + 2, borderRadius: 999 },
  musicScroll: { alignSelf: 'stretch', marginHorizontal: -spacing.lg },
  musicList: { gap: spacing.xs, paddingHorizontal: spacing.lg },
  musicChip: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs + 2, borderRadius: 999, borderWidth: 1.5 },
  slider: { width: '100%', height: 40 },
  times: { flexDirection: 'row', justifyContent: 'space-between' },
  buttons: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xl, marginVertical: spacing.md },
  play: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center' },
  playIcon: { marginLeft: 4 },
});
