import { useEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';
import { Flame } from 'lucide-react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { AppText, PressableScale } from '@/components/ui';
import { radii, spacing } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';

export function StreakBadge({ days, onPress }: { days: number; onPress?: () => void }) {
  const { colors } = useAppTheme();
  const active = days > 0;
  // The flame jumps when the streak grows.
  const prev = useRef(days);
  const pop = useSharedValue(0);
  useEffect(() => {
    if (days > prev.current) pop.value = withSequence(withTiming(1, { duration: 180 }), withSpring(0, { damping: 5, stiffness: 160 }));
    prev.current = days;
  }, [days, pop]);
  const flameStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -6 * pop.value }, { scale: 1 + 0.35 * pop.value }, { rotate: `${-10 * pop.value}deg` }],
  }));
  return (
    <PressableScale
      onPress={onPress}
      disabled={!onPress}
      hapticStyle="selection"
      accessibilityLabel={`${days} day streak`}
      style={[styles.badge, { backgroundColor: active ? '#FFE9D6' : colors.surface, borderColor: active ? '#FFC58F' : colors.border }]}
    >
      <Animated.View style={flameStyle}>
        <Flame size={18} color={active ? '#F07A2B' : colors.textSubtle} fill={active ? '#F9A13A' : 'transparent'} />
      </Animated.View>
      <AppText variant="label" color={active ? '#A84A0F' : colors.textMuted}>
        {days}
      </AppText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.sm,
    height: 40,
    borderRadius: radii.pill,
    borderWidth: 1,
  },
});
