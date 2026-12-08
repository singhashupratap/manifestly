import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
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
import { TrialTimeline } from '@/components/paywall/TrialTimeline';
import { AppText, Button, GlassCard, IconButton, PressableScale } from '@/components/ui';
import { TRIAL_LENGTH_DAYS } from '@/constants/products';
import { HIT_SLOP, fontFamilies, radii, spacing } from '@/constants/theme';
import { GOALS } from '@/data/goals';
import { TRIAL_COMPARISON_ROWS } from '@/features/gating';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useEntitlement } from '@/hooks/useEntitlement';
import { usePurchaseFlow } from '@/hooks/usePurchaseFlow';
import { useUserStore } from '@/store/useUserStore';
import type { BillingPlan } from '@/types';

/** What Pro does with the user's own wish and goals — the personal reasons to start the trial. */
function proPerks(hasWish: boolean, goalNames: string[]): { emoji: string; text: string }[] {
  const goals = goalNames.length ? goalNames.join(', ') : 'every goal';
  return [
    hasWish
      ? { emoji: '🌠', text: 'Pin your wish on a Wishes vision board' }
      : { emoji: '🌠', text: 'A Wishes vision board for your car, home, land, love…' },
    { emoji: '🎬', text: 'Watch it come alive in a 1-tap Mind Movie' },
    { emoji: '🎙️', text: 'Hear it in your own voice with music, even as you sleep' },
    { emoji: '♾️', text: `Unlimited affirmations for ${goals}` },
    { emoji: '🧘', text: 'Every guided meditation and all 16 sounds, offline' },
  ];
}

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
  const firstName = useUserStore((s) => s.profile.firstName);
  const wish = useUserStore((s) => s.profile.wish?.trim() ?? '');
  const goalIds = useUserStore((s) => s.profile.goals);
  const goalNames = GOALS.filter((g) => goalIds.includes(g.id)).map((g) => g.title.split(' ')[0]);
  const perks = proPerks(!!wish, goalNames);
  const reassurance = trialReassurance(selected);
  const headline = wish
    ? `${firstName ? `${firstName}, your` : 'Your'} wish is ready to manifest`
    : trialAvailable
      ? `Unlock Your Full Manifestation Ritual — Free for ${TRIAL_LENGTH_DAYS} Days`
      : 'Unlock Your Full Manifestation Ritual';

  // The offer is shown once; whatever the user does next, don't show it again on launch.
  useEffect(() => {
    useUserStore.getState().markTrialOfferSeen();
  }, []);

  // Leave exactly once: a purchase flips `isPro` (effect below) *and* resolves buyPlan.
  const closed = useRef(false);
  const close = () => {
    if (closed.current) return;
    closed.current = true;
    router.replace('/home');
  };

  // Already entitled (e.g. restored on another device): nothing to sell here.
  useEffect(() => {
    if (isPro) close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPro]);

  const start = async () => {
    if (await buyPlan(plan)) close();
  };

  const onRestore = async () => {
    if (await restore()) close();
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
            {headline}
          </AppText>
          {wish ? (
            <View style={[styles.wishCard, { backgroundColor: colors.goldSoft, borderColor: colors.gold }]}>
              <AppText style={styles.wishText} align="center">
                “{wish}”
              </AppText>
              <AppText variant="caption" tone="muted" align="center">
                ✓ Saved as your first affirmation
              </AppText>
            </View>
          ) : null}
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(120).duration(500)}>
          <GlassCard>
            <View style={styles.highlights}>
              <AppText variant="label" tone="primary">
                {wish ? 'With Pro, live your wish every day' : 'With Pro you get'}
              </AppText>
              {perks.map((p) => (
                <View key={p.text} style={styles.perk}>
                  <AppText style={styles.perkEmoji}>{p.emoji}</AppText>
                  <AppText variant="body" style={styles.flex}>
                    {p.text}
                  </AppText>
                </View>
              ))}
            </View>
          </GlassCard>
        </Animated.View>

        {trialAvailable ? (
          <Animated.View entering={FadeInDown.delay(170).duration(500)}>
            <GlassCard>
              <TrialTimeline />
            </GlassCard>
          </Animated.View>
        ) : null}

        <Animated.View entering={FadeInDown.delay(220).duration(500)}>
          <PlanSelector plans={plans} selected={plan} onSelect={setPlan} />
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(260).duration(500)} style={styles.compare}>
          <AppText variant="label" tone="muted" align="center">
            Free vs Pro
          </AppText>
          <ComparisonTable rows={TRIAL_COMPARISON_ROWS} />
        </Animated.View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
        <Button
          title={selected.hasFreeTrial ? `Start My ${TRIAL_LENGTH_DAYS}-Day Free Trial` : 'Subscribe Now'}
          onPress={start}
          loading={isPurchasing}
          disabled={restoring}
          testID="start-trial"
        />
        {reassurance ? (
          <AppText variant="caption" color={colors.success} align="center" style={styles.reassure}>
            {reassurance}
          </AppText>
        ) : null}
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
  perk: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  perkEmoji: { fontSize: 18, lineHeight: 24, width: 26 },
  flex: { flex: 1 },
  wishCard: { alignSelf: 'stretch', padding: spacing.md, borderRadius: radii.xl, borderWidth: 1, gap: 4 },
  wishText: { fontFamily: fontFamilies.serifItalic, fontSize: 21, lineHeight: 29 },
  compare: { gap: spacing.sm },
  reassure: { fontFamily: fontFamilies.sansSemiBold },
  footer: { paddingHorizontal: spacing.xl, paddingTop: spacing.sm, gap: spacing.sm },
  disclosure: { fontSize: 11, lineHeight: 15 },
});
