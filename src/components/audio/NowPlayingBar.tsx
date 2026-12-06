import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Pause, Play, Timer, X } from 'lucide-react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useShallow } from 'zustand/react/shallow';
import { AppText, IconButton, PressableScale } from '@/components/ui';
import { radii, shadow, spacing } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useNow } from '@/hooks/useNow';
import { formatDuration } from '@/lib/dates';
import { stop, togglePlayPause } from '@/services/audioEngine';
import { usePlaybackStore } from '@/store/usePlaybackStore';

export const NOW_PLAYING_HEIGHT = 60;

/** Floating mini player shown above the tab bar while audio is active. */
export function NowPlayingBar({ bottom }: { bottom: number }) {
  const { colors } = useAppTheme();
  const p = usePlaybackStore(
    useShallow((s) => ({ status: s.status, title: s.title, subtitle: s.subtitle, kind: s.kind, meditationId: s.meditationId, sleepEndsAt: s.sleepEndsAt })),
  );
  const now = useNow(p.sleepEndsAt !== null);
  if (p.status === 'idle') return null;
  const playing = p.status === 'playing';
  const sleepLeft = p.sleepEndsAt ? Math.max(0, (p.sleepEndsAt - now) / 1000) : null;

  return (
    <Animated.View entering={FadeInDown.duration(250)} exiting={FadeOutDown.duration(200)} style={[styles.wrap, { bottom }, shadow(2)]}>
      <PressableScale
        onPress={() => {
          if (p.kind === 'meditation' && p.meditationId) router.push({ pathname: '/player/[id]', params: { id: p.meditationId } });
        }}
        hapticStyle="selection"
        pressedScale={0.99}
        accessibilityLabel={`Now playing: ${p.title}`}
        style={[styles.bar, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
      >
        <View style={styles.flex}>
          <AppText variant="label" numberOfLines={1}>
            {p.title}
          </AppText>
          <View style={styles.sub}>
            {sleepLeft !== null ? <Timer size={12} color={colors.primary} /> : null}
            <AppText variant="caption" tone={sleepLeft !== null ? 'primary' : 'muted'} numberOfLines={1}>
              {sleepLeft !== null ? `Sleep in ${formatDuration(sleepLeft)}` : p.subtitle}
            </AppText>
          </View>
        </View>
        <IconButton
          icon={playing ? <Pause size={20} color="#FFFFFF" fill="#FFFFFF" /> : <Play size={20} color="#FFFFFF" fill="#FFFFFF" />}
          onPress={togglePlayPause}
          accessibilityLabel={playing ? 'Pause' : 'Play'}
          variant="plain"
          size={42}
          style={{ backgroundColor: colors.primary }}
        />
        <IconButton icon={<X size={18} color={colors.textMuted} />} onPress={stop} accessibilityLabel="Stop playback" variant="plain" size={38} />
      </PressableScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: spacing.md, right: spacing.md },
  bar: {
    height: NOW_PLAYING_HEIGHT,
    borderRadius: radii.xl,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingLeft: spacing.lg,
    paddingRight: spacing.xs,
  },
  flex: { flex: 1, gap: 2 },
  sub: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
