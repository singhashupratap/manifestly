import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Sparkles, X } from 'lucide-react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { track } from '@/services/analytics';
import { notePaywallShown } from '@/services/review';
import { AnimatedGradient } from '@/components/backgrounds/AnimatedGradient';
import { subscriptionDisclosure } from '@/components/paywall/disclosure';
import { LegalFooter } from '@/components/paywall/LegalFooter';
import { PlanSelector } from '@/components/paywall/PlanSelector';
import { TrialTimeline } from '@/components/paywall/TrialTimeline';
import { AppText, Button, GlassCard, IconButton, PressableScale } from '@/components/ui';
import { TRIAL_LENGTH_DAYS } from '@/constants/products';
import { HIT_SLOP, spacing } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useEntitlement } from '@/hooks/useEntitlement';
import { usePurchaseFlow } from '@/hooks/usePurchaseFlow';
import { useUserStore } from '@/store/useUserStore';
import type { BillingPlan } from '@/types';

const HIGHLIGHTS = [
  'All affirmation categories & premium themes',
  'Unlimited own-voice recordings + frequency library',
  '1-Tap Mind Movie from your vision board',
  'Full guided meditation library, offline',
];

/** Screen 4 — Soft onboarding paywall (7-day free trial offer). */
export default function TrialPaywall() {
  useEffect(() => {
    notePaywallShown();
    track('paywall_view', { reason: 'trial' });
  }, []);
  const insets = useSafeAreaInsets();
  const { colors, scheme } = useAppTheme();
  const { isPro } = useEntitlement();
  const { plans, trialAvailable, isPurchasing, restoring, buyPlan, restore } = usePurchaseFlow();
  const [plan, setPlan] = useState<BillingPlan>('yearly');
  const selected = plans[plan];

  // The offer is shown once; whatever the user does next, don't show it again on launch.
  useEffect(() => {
    useUserStore.getState().markTrialOfferSeen();
  }, []);

  // Already entitled (e.g. restored on another device): nothing to sell here.
  useEffect(() => {
    if (isPro) router.replace('/home');
  }, [isPro]);

  const close = () => router.replace('/home');

  const start = async () => {
    if (await buyPlan(plan)) router.replace('/home');
  };

  const onRestore = async () => {
    if (await restore()) router.replace('/home');
  };

  return (
    <View style={styles.root}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <AnimatedGradient />

      <View style={[styles.topBar, { paddingTop: insets.top + spacing.xs }]}>
        <PressableScale
          onPress={close}
          hitSlop={HIT_SLOP}
          hapticStyle="selection"
          accessibilityRole="button"
          accessibilityLabel="Continue with limited free version"
          style={styles.limited}
        >
          <AppText variant="caption" tone="muted">
            Continue with Limited Free Version
          </AppText>
        </PressableScale>
        <IconButton icon={<X size={20} color={colors.text} />} onPress={close} accessibilityLabel="Close" variant="glass" size={38} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Animated.View entering={FadeInDown.duration(500)} style={styles.hero}>
          <View style={[styles.badge, { backgroundColor: colors.goldSoft }]}>
            <Sparkles size={14} color={colors.gold} />
            <AppText variant="overline" tone="gold">
              Manifestly Pro
            </AppText>
          </View>
          <AppText variant="title" align="center" accessibilityRole="header">
            {trialAvailable
              ? `Unlock Your Full Manifestation Ritual — Free for ${TRIAL_LENGTH_DAYS} Days`
              : 'Unlock Your Full Manifestation Ritual'}
          </AppText>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(120).duration(500)}>
          <GlassCard>
            {trialAvailable ? (
              <TrialTimeline />
            ) : (
              <View style={styles.highlights}>
                {HIGHLIGHTS.map((h) => (
                  <AppText key={h} variant="body">
                    ✓ {h}
                  </AppText>
                ))}
              </View>
            )}
          </GlassCard>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(220).duration(500)}>
          <PlanSelector plans={plans} selected={plan} onSelect={setPlan} />
        </Animated.View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
        <Button
          title={selected.hasFreeTrial ? `Start ${TRIAL_LENGTH_DAYS}-Day Free Trial` : 'Subscribe Now'}
          onPress={start}
          loading={isPurchasing}
          disabled={restoring}
          testID="start-trial"
        />
        <AppText variant="caption" tone="subtle" align="center" style={styles.disclosure}>
          {subscriptionDisclosure(selected)}
        </AppText>
        <LegalFooter onRestore={onRestore} restoring={restoring} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  limited: { paddingVertical: spacing.xs },
  scroll: { paddingHorizontal: spacing.xl, paddingTop: spacing.md, paddingBottom: spacing.xl, gap: spacing.xl },
  hero: { alignItems: 'center', gap: spacing.md },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: 999,
  },
  highlights: { gap: spacing.sm },
  footer: { paddingHorizontal: spacing.xl, paddingTop: spacing.sm, gap: spacing.sm },
  disclosure: { fontSize: 11, lineHeight: 15 },
});
