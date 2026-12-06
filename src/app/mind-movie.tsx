import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Pause, Play, X } from 'lucide-react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useShallow } from 'zustand/react/shallow';
import { AppText, IconButton } from '@/components/ui';
import { VisionText } from '@/components/vision/VisionText';
import { spacing } from '@/constants/theme';
import { localizedText } from '@/data/i18n';
import { buildFeed } from '@/features/affirmationFeed';
import { canPlayMindMovie } from '@/features/gating';
import { useEntitlement } from '@/hooks/useEntitlement';
import { personalize } from '@/lib/text';
import * as engine from '@/services/audioEngine';
import { mediaUri } from '@/services/mediaFiles';
import { useAudioLibraryStore } from '@/store/useAudioLibraryStore';
import { usePlaybackStore } from '@/store/usePlaybackStore';
import { useUserStore } from '@/store/useUserStore';
import { selectAllVisionItems, useVisionStore } from '@/store/useVisionStore';
import type { VisionItem } from '@/types';

const SLIDE_MS = 6000;
const MOVIE_TITLE = 'Mind Movie';
const MAX_SEGMENTS = 20;

/** 1-tap Mind Movie: vision photos with slow zoom, affirmations and your voice over music. */
export default function MindMovieScreen() {
  const insets = useSafeAreaInsets();
  const { tier } = useEntitlement();
  const items = useVisionStore(useShallow(selectAllVisionItems));
  const firstName = useUserStore((s) => s.profile.firstName);
  const categories = useUserStore((s) => s.preferences.feedCategories);
  const language = useUserStore((s) => s.preferences.affirmationLanguage);
  const form = useUserStore((s) => s.preferences.grammarForm);

  const lines = useMemo(
    () => buildFeed({ kind: 'mix', categories }, tier).map((f) => personalize(localizedText(f.affirmation, language, form), firstName)),
    [categories, tier, firstName, language, form],
  );

  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const progress = useSharedValue(0);
  const remaining = useRef(SLIDE_MS);
  const shownIndex = useRef(-1);

  // Soundtrack: the user's recordings on loop over their chosen soundscape.
  useEffect(() => {
    if (!canPlayMindMovie(tier).allowed || items.length === 0) {
      router.back();
      return;
    }
    void engine.playVoiceSession(useAudioLibraryStore.getState().recordings, { loop: true, title: MOVIE_TITLE });
    return () => {
      if (usePlaybackStore.getState().title === MOVIE_TITLE) engine.stop();
    };
    // Run once per open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Slide clock, pausable.
  useEffect(() => {
    if (items.length === 0) return;
    if (shownIndex.current !== index) {
      shownIndex.current = index;
      remaining.current = SLIDE_MS;
      progress.value = 0;
    }
    if (paused) {
      cancelAnimation(progress);
      remaining.current = Math.max(0, (1 - progress.value) * SLIDE_MS);
      return;
    }
    const ms = remaining.current;
    progress.value = withTiming(1, { duration: ms, easing: Easing.linear });
    const t = setTimeout(() => setIndex((i) => (i + 1) % items.length), ms);
    return () => clearTimeout(t);
  }, [index, paused, items.length, progress]);

  const go = (delta: number) => {
    if (items.length === 0) return;
    setIndex((i) => (i + delta + items.length) % items.length);
  };

  const togglePause = () => {
    setPaused((p) => !p);
    engine.togglePlayPause();
  };

  if (items.length === 0) return <View style={styles.root} />;
  const item = items[index % items.length];
  const line = lines[index % Math.max(1, lines.length)] || '';
  const segments = Math.min(items.length, MAX_SEGMENTS);

  return (
    <View style={styles.root}>
      <Slide key={item.id} item={item} paused={paused} />
      <LinearGradient colors={['rgba(0,0,0,0.45)', 'transparent', 'transparent', 'rgba(0,0,0,0.65)']} locations={[0, 0.25, 0.55, 1]} style={StyleSheet.absoluteFill} />

      {/* Tap zones: left = previous, right = next. */}
      <View style={styles.tapZones}>
        <Pressable style={styles.flex} onPress={() => go(-1)} accessibilityLabel="Previous image" />
        <Pressable style={styles.flex} onPress={() => go(1)} accessibilityLabel="Next image" />
      </View>

      <View style={[styles.top, { paddingTop: insets.top + spacing.sm }]} pointerEvents="box-none">
        <View style={styles.segments}>
          {items.length <= MAX_SEGMENTS ? (
            Array.from({ length: segments }, (_, i) => <Segment key={i} state={i < index ? 'done' : i === index ? 'active' : 'todo'} progress={progress} />)
          ) : (
            <Segment state="active" progress={progress} />
          )}
        </View>
        <View style={styles.topRow}>
          <AppText variant="overline" color="rgba(255,255,255,0.85)">
            Mind Movie · {index + 1}/{items.length}
          </AppText>
          <View style={styles.actions}>
            <IconButton
              icon={paused ? <Play size={20} color="#FFFFFF" fill="#FFFFFF" /> : <Pause size={20} color="#FFFFFF" fill="#FFFFFF" />}
              variant="glass"
              onPress={togglePause}
              accessibilityLabel={paused ? 'Play' : 'Pause'}
            />
            <IconButton icon={<X size={22} color="#FFFFFF" />} variant="glass" onPress={() => router.back()} accessibilityLabel="Close Mind Movie" />
          </View>
        </View>
      </View>

      {item.caption ? (
        // The user's own words, in the style they chose on the board.
        <Animated.View
          key={`${item.id}-words`}
          entering={FadeIn.duration(900).delay(300)}
          exiting={FadeOut.duration(300)}
          style={[styles.words, { top: insets.top + 90, bottom: insets.bottom + spacing.lg }]}
          pointerEvents="none"
          accessibilityLiveRegion="polite"
        >
          <VisionText text={item.caption} style={item.textStyle} size={32} padding={spacing.xl} />
        </Animated.View>
      ) : (
        <View style={[styles.bottom, { paddingBottom: insets.bottom + spacing.xl }]} pointerEvents="none">
          <Animated.View key={`${item.id}-line`} entering={FadeIn.duration(900).delay(300)} exiting={FadeOut.duration(300)}>
            <AppText variant="affirmationSerif" color="#FFFFFF" align="center" style={styles.line} accessibilityLiveRegion="polite">
              {line}
            </AppText>
          </Animated.View>
        </View>
      )}
    </View>
  );
}

function Slide({ item, paused }: { item: VisionItem; paused: boolean }) {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const drift = useSharedValue(0);
  const direction = useRef(Math.random() > 0.5 ? 1 : -1).current;

  useEffect(() => {
    if (reduceMotion) return;
    if (paused) {
      cancelAnimation(scale);
      cancelAnimation(drift);
      return;
    }
    const opts = { duration: SLIDE_MS + 1500, easing: Easing.out(Easing.quad) };
    scale.value = withTiming(1.14, opts);
    drift.value = withTiming(direction * 18, opts);
  }, [paused, reduceMotion, scale, drift, direction]);

  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }, { translateX: drift.value }] }));

  return (
    <Animated.View style={StyleSheet.absoluteFill} entering={FadeIn.duration(700)} exiting={FadeOut.duration(700)}>
      <Animated.View style={[StyleSheet.absoluteFill, style]}>
        <Image source={{ uri: mediaUri(item.uri) }} style={StyleSheet.absoluteFill} contentFit="cover" />
      </Animated.View>
    </Animated.View>
  );
}

function Segment({ state, progress }: { state: 'done' | 'active' | 'todo'; progress: SharedValue<number> }) {
  const fill = useAnimatedStyle(() => ({
    width: `${(state === 'done' ? 1 : state === 'active' ? progress.value : 0) * 100}%`,
  }));
  return (
    <View style={styles.segmentTrack}>
      <Animated.View style={[styles.segmentFill, fill]} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000000' },
  flex: { flex: 1 },
  tapZones: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, flexDirection: 'row' },
  top: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: spacing.md, gap: spacing.sm },
  segments: { flexDirection: 'row', gap: 4 },
  segmentTrack: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.3)', overflow: 'hidden' },
  segmentFill: { height: '100%', backgroundColor: '#FFFFFF' },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  actions: { flexDirection: 'row', gap: spacing.sm },
  words: { position: 'absolute', left: 0, right: 0 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.xl },
  line: { textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 12, textShadowOffset: { width: 0, height: 2 } },
});
