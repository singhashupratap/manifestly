import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import Slider from '@react-native-community/slider';
import { ChevronDown, CircleCheck, Download, Pause, Play, RotateCcw, RotateCw } from 'lucide-react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Button, IconButton, PressableScale } from '@/components/ui';
import { spacing } from '@/constants/theme';
import { MEDITATION_CATEGORIES, getMeditation } from '@/data/meditations';
import { canDownloadMeditation, canPlayMeditation } from '@/features/gating';
import { useEntitlement } from '@/hooks/useEntitlement';
import { useGate } from '@/hooks/useGate';
import { formatDuration } from '@/lib/dates';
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
  const downloadedPath = useAudioLibraryStore((s) => (meditation ? s.downloads[meditation.id] ?? null : null));

  const [scrub, setScrub] = useState<number | null>(null);
  const [completed, setCompleted] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const lastPosition = useRef(0);
  const wasThis = useRef(false);

  // Start this session on open unless it's already the one playing.
  useEffect(() => {
    if (!meditation) return;
    if (!canPlayMeditation(tier, meditation).allowed) {
      router.back();
      return;
    }
    if (usePlaybackStore.getState().meditationId !== meditation.id) {
      void engine.playMeditation(meditation, useAudioLibraryStore.getState().downloads[meditation.id] ?? null);
    }
    // Only on open: replays are explicit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meditation?.id]);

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
    if (!isThis) {
      setCompleted(false);
      void engine.playMeditation(meditation, downloadedPath);
      return;
    }
    engine.togglePlayPause();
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

        <View style={styles.cueBox} accessibilityLiveRegion="polite">
          {completed ? (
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
                  {cue.text}
                </AppText>
              </Animated.View>
            ) : null
          ) : null}
        </View>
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
  slider: { width: '100%', height: 40 },
  times: { flexDirection: 'row', justifyContent: 'space-between' },
  buttons: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xl, marginVertical: spacing.md },
  play: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center' },
  playIcon: { marginLeft: 4 },
});
