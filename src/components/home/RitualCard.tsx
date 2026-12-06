import { StyleSheet, View } from 'react-native';
import { BookOpenText, Check, Headphones, HeartHandshake, type LucideIcon } from 'lucide-react-native';
import { useEffect } from 'react';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { AppText, GlassCard, PressableScale } from '@/components/ui';
import { radii, spacing } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { RitualProgress, RitualStep } from '@/types';

const STEPS: { step: RitualStep; label: string; hint: string; Icon: LucideIcon }[] = [
  { step: 'affirmation', label: 'Read', hint: 'Affirmation', Icon: BookOpenText },
  { step: 'audio', label: 'Listen', hint: 'Audio', Icon: Headphones },
  { step: 'gratitude', label: '1-Min', hint: 'Gratitude', Icon: HeartHandshake },
];

export interface RitualCardProps {
  ritual: RitualProgress;
  onStepPress: (step: RitualStep) => void;
}

/** "Today's 5-Minute Ritual" — three checkable micro-steps with progress. */
export function RitualCard({ ritual, onStepPress }: RitualCardProps) {
  const { colors } = useAppTheme();
  const done = STEPS.filter((s) => ritual[s.step]).length;
  const complete = done === STEPS.length;
  const progress = useSharedValue(done / STEPS.length);
  useEffect(() => {
    progress.value = withTiming(done / STEPS.length, { duration: 500 });
  }, [done, progress]);
  const barStyle = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

  return (
    <GlassCard padded={false} style={styles.card}>
      <View style={styles.header}>
        <View style={styles.flex}>
          <AppText variant="heading">Today's 5-Minute Ritual</AppText>
          {complete ? (
            <Animated.View entering={FadeIn}>
              <AppText variant="caption" tone="primary">
                Ritual complete — beautifully done ✨
              </AppText>
            </Animated.View>
          ) : (
            <AppText variant="caption" tone="muted">
              {done} of {STEPS.length} complete
            </AppText>
          )}
        </View>
      </View>
      <View style={[styles.track, { backgroundColor: colors.border }]}>
        <Animated.View style={[styles.fill, { backgroundColor: colors.primary }, barStyle]} />
      </View>
      <View style={styles.steps}>
        {STEPS.map(({ step, label, hint, Icon }, i) => {
          const checked = ritual[step];
          return (
            <PressableScale
              key={step}
              onPress={() => onStepPress(step)}
              hapticStyle="selection"
              accessibilityRole="checkbox"
              accessibilityState={{ checked }}
              accessibilityLabel={`Step ${i + 1}: ${label} ${hint}${checked ? ', done' : ''}`}
              style={[styles.step, { backgroundColor: checked ? colors.primarySoft : colors.surface, borderColor: checked ? colors.primary : colors.border }]}
            >
              <View style={[styles.icon, { backgroundColor: checked ? colors.primary : colors.primarySoft }]}>
                {checked ? <Check size={16} color="#FFFFFF" strokeWidth={3} /> : <Icon size={16} color={colors.primary} />}
              </View>
              <View style={styles.stepText}>
                <AppText variant="label" style={styles.stepLabel} numberOfLines={1} align="center">
                  {label}
                </AppText>
                <AppText variant="caption" tone="muted" style={styles.stepHint} numberOfLines={1} align="center">
                  {hint}
                </AppText>
              </View>
            </PressableScale>
          );
        })}
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg },
  flex: { flex: 1 },
  track: { height: 4, borderRadius: 2, marginHorizontal: spacing.lg, marginTop: spacing.sm, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2 },
  steps: { flexDirection: 'row', gap: spacing.xs, paddingHorizontal: spacing.md, marginTop: spacing.md },
  step: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    paddingVertical: spacing.sm,
    paddingHorizontal: 4,
    borderRadius: radii.lg,
    borderWidth: 1,
  },
  stepText: { alignItems: 'center', alignSelf: 'stretch' },
  icon: { width: 28, height: 28, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  stepLabel: { fontSize: 13, lineHeight: 16 },
  stepHint: { fontSize: 11, lineHeight: 14 },
});
