import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Sparkles, X } from 'lucide-react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { track } from '@/services/analytics';
import { notePaywallShown } from '@/services/review';
import { AnimatedGradient } from '@/components/backgrounds/AnimatedGradient';
import { ComparisonTable } from '@/components/paywall/ComparisonTable';
import { subscriptionDisclosure, trialReassurance } from '@/components/paywall/disclosure';
import { LegalFooter } from '@/components/paywall/LegalFooter';
import { PlanSelector } from '@/components/paywall/PlanSelector';
import { AppText, Button, IconButton } from '@/components/ui';
import { TRIAL_LENGTH_DAYS } from '@/constants/products';
import { radii, spacing } from '@/constants/theme';
import { PAYWALL_COPY } from '@/features/gating';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useEntitlement } from '@/hooks/useEntitlement';
import { usePurchaseFlow } from '@/hooks/usePurchaseFlow';
import type { BillingPlan, PaywallReason } from '@/types';

const isReason = (r: unknown): r is PaywallReason => typeof r === 'string' && r in PAYWALL_COPY;

/** Screen 9 — Dedicated paywall, opened whenever a locked feature is tapped. */
export default function Paywall() {
  const params = useLocalSearchParams<{ reason?: string }>();
  const reason: PaywallReason = isReason(params.reason) ? params.reason : 'profile';
  useEffect(() => {
    notePaywallShown();
    track('paywall_view', { reason });
  }, [reason]);
  const copy = PAYWALL_COPY[reason];
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const { isPro } = useEntitlement();
  const { plans, isPurchasing, restoring, buyPlan, restore } = usePurchaseFlow();
  const [plan, setPlan] = useState<BillingPlan>('yearly');
  const selected = plans[plan];

  // Close exactly once: a purchase flips `isPro` (effect below) *and* resolves buyPlan,
  // and going back twice would also pop the screen that opened the paywall.
  const closed = useRef(false);
  const close = () => {
    if (closed.current) return;
    closed.current = true;
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  // Unlocked from elsewhere (restore, developer switch): nothing left to sell.
  useEffect(() => {
    if (isPro) close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPro]);

  const subscribe = async () => {
    if (await buyPlan(plan)) close();
  };

  return (
    <View style={styles.root}>
      <AnimatedGradient />
      <View style={[styles.topBar, { paddingTop: insets.top + spacing.xs }]}>
        <IconButton icon={<X size={20} color={colors.text} />} onPress={close} accessibilityLabel="Close" variant="glass" size={38} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Animated.View entering={FadeInDown.duration(450)} style={styles.hero}>
          <View style={[styles.badge, { backgroundColor: colors.goldSoft }]}>
            <Sparkles size={14} color={colors.gold} />
            <AppText variant="overline" tone="gold">
              Manifestly Pro
            </AppText>
          </View>
          <AppText variant="title" align="center" accessibilityRole="header">
            {copy.title}
          </AppText>
          <AppText variant="body" tone="muted" align="center">
            {copy.subtitle}
          </AppText>
        </Animated.View>

        {/* Plans first: the price is the decision, so it is visible without scrolling. */}
        <Animated.View entering={FadeInDown.delay(100).duration(450)}>
          <PlanSelector plans={plans} selected={plan} onSelect={setPlan} />
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(180).duration(450)} style={styles.compare}>
          <AppText variant="label" tone="muted" align="center">
            Free vs Pro
          </AppText>
          <ComparisonTable />
        </Animated.View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
        <Button
          title={selected.hasFreeTrial ? `Start ${TRIAL_LENGTH_DAYS}-Day Free Trial` : `Go Pro · ${selected.priceString}`}
          variant="primary"
          onPress={subscribe}
          loading={isPurchasing}
          disabled={restoring}
        />
        {trialReassurance(selected) ? (
          <AppText variant="caption" color={colors.success} align="center" style={styles.reassure}>
            {trialReassurance(selected)}
          </AppText>
        ) : null}
        <AppText variant="caption" tone="subtle" align="center" style={styles.disclosure}>
          {subscriptionDisclosure(selected)}
        </AppText>
        <LegalFooter onRestore={async () => { if (await restore()) close(); }} restoring={restoring} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: spacing.lg },
  scroll: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xl, gap: spacing.xl },
  hero: { alignItems: 'center', gap: spacing.sm },
  compare: { gap: spacing.sm },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.sm, paddingVertical: 6, borderRadius: radii.pill },
  footer: { paddingHorizontal: spacing.xl, paddingTop: spacing.sm, gap: spacing.sm },
  disclosure: { fontSize: 11, lineHeight: 15 },
  reassure: { fontFamily: 'Inter_600SemiBold' },
});
