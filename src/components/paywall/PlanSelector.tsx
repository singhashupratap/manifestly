import { StyleSheet, View } from 'react-native';
import { AppText, PressableScale } from '@/components/ui';
import type { PlanDisplay } from '@/constants/products';
import { radii, spacing } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { BillingPlan } from '@/types';

export interface PlanSelectorProps {
  plans: Record<BillingPlan, PlanDisplay>;
  selected: BillingPlan;
  onSelect: (plan: BillingPlan) => void;
}

export function PlanSelector({ plans, selected, onSelect }: PlanSelectorProps) {
  return (
    <View style={styles.wrap} accessibilityRole="radiogroup">
      <PlanCard plan={plans.yearly} selected={selected === 'yearly'} onPress={() => onSelect('yearly')} />
      <PlanCard plan={plans.monthly} selected={selected === 'monthly'} onPress={() => onSelect('monthly')} />
    </View>
  );
}

function PlanCard({ plan, selected, onPress }: { plan: PlanDisplay; selected: boolean; onPress: () => void }) {
  const { colors } = useAppTheme();
  const isYearly = plan.plan === 'yearly';
  const badge = isYearly ? `Best Value${plan.savingsPercent ? ` · Save ${plan.savingsPercent}%` : ''}` : null;
  const period = isYearly ? '/year' : '/month';
  return (
    <PressableScale
      onPress={onPress}
      hapticStyle="selection"
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`${plan.title}, ${plan.priceString} ${period}${badge ? `, ${badge}` : ''}`}
      style={[
        styles.card,
        {
          borderColor: selected ? colors.primary : colors.border,
          backgroundColor: selected ? colors.primarySoft : colors.surface,
        },
      ]}
    >
      {badge ? (
        <View style={[styles.badge, { backgroundColor: colors.gold }]}>
          <AppText variant="overline" color="#2A1F08">
            {badge}
          </AppText>
        </View>
      ) : null}
      <View style={[styles.radio, { borderColor: selected ? colors.primary : colors.textSubtle }]}>
        {selected ? <View style={[styles.radioDot, { backgroundColor: colors.primary }]} /> : null}
      </View>
      <View style={styles.flex}>
        <AppText variant="heading">{plan.title}</AppText>
        <AppText variant="caption" tone="muted">
          {isYearly ? `${plan.perMonthString} · billed yearly` : 'Billed monthly'}
        </AppText>
      </View>
      <View style={styles.price}>
        <AppText variant="heading">{plan.priceString}</AppText>
        <AppText variant="caption" tone="muted">
          {period}
        </AppText>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.xl,
    borderWidth: 2,
  },
  badge: {
    position: 'absolute',
    top: -11,
    right: spacing.lg,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 11, height: 11, borderRadius: 6 },
  flex: { flex: 1, gap: 2 },
  price: { alignItems: 'flex-end' },
});
