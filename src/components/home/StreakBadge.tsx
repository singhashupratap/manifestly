import { StyleSheet } from 'react-native';
import { Flame } from 'lucide-react-native';
import { AppText, PressableScale } from '@/components/ui';
import { radii, spacing } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';

export function StreakBadge({ days, onPress }: { days: number; onPress?: () => void }) {
  const { colors } = useAppTheme();
  const active = days > 0;
  return (
    <PressableScale
      onPress={onPress}
      disabled={!onPress}
      hapticStyle="selection"
      accessibilityLabel={`${days} day streak`}
      style={[styles.badge, { backgroundColor: active ? '#FFE9D6' : colors.surface, borderColor: active ? '#FFC58F' : colors.border }]}
    >
      <Flame size={18} color={active ? '#F07A2B' : colors.textSubtle} fill={active ? '#F9A13A' : 'transparent'} />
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
