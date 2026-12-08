import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ChevronDown, SlidersHorizontal } from 'lucide-react-native';
import Animated, { FadeIn, FadeOut, LinearTransition, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { AppText, GlassCard, PressableScale } from '@/components/ui';
import { spacing } from '@/constants/theme';
import { getSoundscape } from '@/data/soundscapes';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useAudioLibraryStore } from '@/store/useAudioLibraryStore';
import { MixerCard } from './MixerCard';
import { SleepLoopCard } from './SleepLoopCard';

/** One tidy, collapsible card for background sound, volumes and Sleep Loop. */
export function ListeningSettings({ recordingCount, onPlayLoop }: { recordingCount: number; onPlayLoop: () => void }) {
  const { colors } = useAppTheme();
  const [open, setOpen] = useState(false);
  const soundscapeId = useAudioLibraryStore((s) => s.mixer.soundscapeId);
  const timer = useAudioLibraryStore((s) => s.sleepTimerMinutes);
  const chevron = useAnimatedStyle(() => ({ transform: [{ rotate: withTiming(open ? '180deg' : '0deg', { duration: 220 }) }] }));

  return (
    <Animated.View layout={LinearTransition.duration(240)}>
      <GlassCard>
        <PressableScale
          onPress={() => setOpen((v) => !v)}
          hapticStyle="selection"
          pressedScale={0.98}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel="Listening settings: background sound, volume and sleep loop"
          style={styles.head}
        >
          <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
            <SlidersHorizontal size={18} color={colors.primary} />
          </View>
          <View style={styles.flex}>
            <AppText variant="heading">Listening settings</AppText>
            <AppText variant="caption" tone="muted" numberOfLines={1}>
              {getSoundscape(soundscapeId).title} · {timer ? `Sleep timer ${timer} min` : 'Sleep loop & timer'}
            </AppText>
          </View>
          <Animated.View style={chevron}>
            <ChevronDown size={20} color={colors.textMuted} />
          </Animated.View>
        </PressableScale>
        {open ? (
          <Animated.View entering={FadeIn.duration(220)} exiting={FadeOut.duration(150)} style={styles.body}>
            <MixerCard bare />
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <SleepLoopCard bare recordingCount={recordingCount} onPlayLoop={onPlayLoop} />
          </Animated.View>
        ) : null}
      </GlassCard>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  icon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: 2 },
  body: { marginTop: spacing.lg, gap: spacing.md },
  divider: { height: StyleSheet.hairlineWidth },
});
