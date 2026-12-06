import { StyleSheet, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { radii, spacing } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';
import { AppText } from './AppText';
import { PressableScale } from './PressableScale';

export interface ChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  emoji?: string;
  /** Larger, full-width style used for onboarding multi-selects. */
  large?: boolean;
  trailing?: React.ReactNode;
}

export function Chip({ label, selected, onPress, emoji, large = false, trailing }: ChipProps) {
  const { colors } = useAppTheme();
  return (
    <PressableScale
      onPress={onPress}
      hapticStyle="selection"
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      style={[
        styles.chip,
        large && styles.large,
        {
          backgroundColor: selected ? colors.primarySoft : colors.surface,
          borderColor: selected ? colors.primary : colors.border,
        },
      ]}
    >
      {emoji ? <AppText style={large ? styles.emojiLarge : styles.emoji}>{emoji}</AppText> : null}
      <AppText variant={large ? 'bodyMedium' : 'label'} style={large ? styles.flex : null} color={selected ? colors.primary : colors.text}>
        {label}
      </AppText>
      {trailing}
      {large ? (
        <View style={[styles.check, { borderColor: selected ? colors.primary : colors.border, backgroundColor: selected ? colors.primary : 'transparent' }]}>
          {selected ? <Check size={14} color="#FFFFFF" strokeWidth={3} /> : null}
        </View>
      ) : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: radii.pill,
    borderWidth: 1.5,
  },
  large: { paddingVertical: spacing.md, paddingHorizontal: spacing.lg, borderRadius: radii.xl, gap: spacing.sm },
  emoji: { fontSize: 15 },
  emojiLarge: { fontSize: 22 },
  flex: { flex: 1 },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
