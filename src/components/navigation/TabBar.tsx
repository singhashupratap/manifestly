import { useEffect, useRef } from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { coachRef } from '@/components/tour/CoachTour';
import { Platform, StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Headphones, Sparkles, Sun, UserRound, type LucideIcon } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, PressableScale } from '@/components/ui';
import { TAB_BAR_HEIGHT, radii, shadow, spacing } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';
import { usePlaybackStore } from '@/store/usePlaybackStore';
import { NOW_PLAYING_HEIGHT } from '@/components/audio/NowPlayingBar';

const TAB_META: Record<string, { label: string; Icon: LucideIcon; order: number }> = {
  home: { label: 'Home', Icon: Sun, order: 0 },
  audio: { label: 'Audio', Icon: Headphones, order: 1 },
  vision: { label: 'Vision', Icon: Sparkles, order: 2 },
  profile: { label: 'Profile', Icon: UserRound, order: 3 },
};

const BAR_MARGIN = spacing.md;

/** Distance from the screen bottom to the top edge of the floating tab bar. */
export function useTabBarTop() {
  const insets = useSafeAreaInsets();
  return TAB_BAR_HEIGHT + Math.max(insets.bottom, BAR_MARGIN);
}

/**
 * Bottom space screens must leave so content isn't hidden behind the floating tab bar
 * (and the mini player when audio is active).
 */
export function useTabBarSpace() {
  const top = useTabBarTop();
  const playerVisible = usePlaybackStore((s) => s.status !== 'idle');
  return top + spacing.sm + (playerVisible ? NOW_PLAYING_HEIGHT + spacing.sm : 0);
}

/** Floating glass tab bar, thumb-friendly with 4 large targets. */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { colors, scheme } = useAppTheme();
  const focusedKey = state.routes[state.index]?.key;
  const routes = state.routes
    .filter((r) => TAB_META[r.name])
    .sort((a, b) => TAB_META[a.name].order - TAB_META[b.name].order);

  return (
    <View
      style={[styles.wrap, { bottom: Math.max(insets.bottom, BAR_MARGIN) }, shadow(3)]}
      accessibilityRole="tablist"
      pointerEvents="box-none"
    >
      <View style={[styles.bar, { borderColor: colors.glassBorder }]} ref={coachRef('tabbar')} collapsable={false}>
        {Platform.OS === 'ios' ? (
          <BlurView intensity={60} tint={scheme === 'dark' ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
        ) : null}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.tabBar }]} />
        {routes.map((route, i) => {
          const { label, Icon } = TAB_META[route.name];
          const focused = route.key === focusedKey;
          const onPress = () => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
          };
          return (
            <PressableScale
              key={route.key}
              onPress={onPress}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
              hapticStyle="selection"
              pressedScale={0.9}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={`${label}, tab, ${i + 1} of ${routes.length}`}
              style={styles.item}
            >
              <TabIcon focused={focused}>
                <View style={[styles.pill, focused && { backgroundColor: colors.primarySoft }]}>
                  <Icon size={22} color={focused ? colors.primary : colors.textSubtle} strokeWidth={focused ? 2.4 : 2} />
                </View>
              </TabIcon>
              <AppText variant="caption" style={styles.label} color={focused ? colors.primary : colors.textSubtle}>
                {label}
              </AppText>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: BAR_MARGIN, right: BAR_MARGIN },
  bar: {
    height: TAB_BAR_HEIGHT,
    borderRadius: radii.xxl,
    borderWidth: 1,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.xs,
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, height: '100%' },
  pill: { paddingHorizontal: 16, paddingVertical: 4, borderRadius: radii.pill },
  label: { fontSize: 11, lineHeight: 13, fontFamily: 'Inter_600SemiBold' },
});

/** Small spring bounce when a tab becomes the selected one. */
function TabIcon({ focused, children }: { focused: boolean; children: React.ReactNode }) {
  const v = useSharedValue(0);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (focused) v.value = withSequence(withTiming(1, { duration: 120 }), withSpring(0, { damping: 6, stiffness: 180 }));
  }, [focused, v]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: -4 * v.value }, { scale: 1 + 0.12 * v.value }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}
