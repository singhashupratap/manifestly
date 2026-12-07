import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { FlaskConical } from 'lucide-react-native';
import { AppText, Button, Chip, GlassCard, SegmentedControl } from '@/components/ui';
import { REGION_PRICES, regionalCatalog } from '@/constants/regionalPricing';
import { deviceLocale, deviceRegion, useActiveRegion, useRegionStore } from '@/lib/region';
import { spacing } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';
import { config, MOCK_OTP_CODE } from '@/lib/config';
import { haptic } from '@/services/haptics';
import { syncReminders } from '@/services/notifications';
import { purchases } from '@/services/purchases';
import { useSubscriptionStore } from '@/store/useSubscriptionStore';
import type { PlanTier } from '@/types';

type Override = 'real' | PlanTier;

const OPTIONS: { value: Override; label: string }[] = [
  { value: 'real', label: 'Real' },
  { value: 'free', label: 'Free' },
  { value: 'trial', label: 'Trial' },
  { value: 'pro', label: 'Pro' },
];

/** Demo toggle: force Free / Trial / Pro to test gating, plus simulated store-account actions. */
export function DeveloperCard() {
  const { colors } = useAppTheme();
  const override = useSubscriptionStore((s) => s.demoOverride);
  const realTier = useSubscriptionStore((s) => s.snapshot.tier);
  const [busy, setBusy] = useState<string | null>(null);
  const regionOverride = useRegionStore((s) => s.override);
  const ipCountry = useRegionStore((s) => s.ipCountry);
  const region = useActiveRegion();
  const autoRegion = ipCountry ?? deviceRegion();

  const setRegion = (code: string | null) => {
    useRegionStore.getState().setOverride(code);
    // Reload so the paywall shows the new country's prices.
    useSubscriptionStore.setState({ catalog: null });
    haptic.selection();
  };
  const sample = regionalCatalog(region, deviceLocale()).plans;

  const setOverride = (v: Override) => {
    // features/bootstrap reacts to the tier change (plan limits, reminders).
    useSubscriptionStore.getState().setDemoOverride(v === 'real' ? null : v);
    haptic.selection();
  };

  const run = async (key: string, action: () => Promise<void>, done: string) => {
    setBusy(key);
    try {
      await action();
      await syncReminders();
      Alert.alert('Done', done);
    } catch (e) {
      Alert.alert('Failed', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const demo = useSubscriptionStore.getState().demo;
  const mock = purchases.mode === 'mock';

  return (
    <GlassCard>
      <View style={styles.body}>
        <View style={styles.title}>
          <FlaskConical size={18} color={colors.primary} />
          <AppText variant="heading">Developer</AppText>
        </View>
        <AppText variant="caption" tone="muted">
          Plan override for testing the freemium gates. Store account: {realTier}.
        </AppText>
        <SegmentedControl options={OPTIONS} value={override ?? 'real'} onChange={setOverride} />
        <AppText variant="caption" tone="subtle">
          Purchases: {mock ? 'Demo store (instant, local)' : 'RevenueCat'} · Auth: {config.useMockAuth ? `Demo (OTP ${MOCK_OTP_CODE})` : 'Supabase'}
        </AppText>
        <AppText variant="label" style={styles.section}>
          Price country
        </AppText>
        <AppText variant="caption" tone="muted">
          {regionOverride ? 'Previewing' : ipCountry ? 'Detected from internet' : 'Detected from device'}: {region} · {sample.monthly.priceString}/month · {sample.yearly.priceString}/year
        </AppText>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <Chip label={`Auto (${autoRegion})`} selected={!regionOverride} onPress={() => setRegion(null)} />
          {Object.entries(REGION_PRICES).map(([code, r]) => (
            <Chip key={code} label={`${r.flag} ${code}`} selected={regionOverride === code} onPress={() => setRegion(code)} />
          ))}
        </ScrollView>
        {mock ? (
          <View style={styles.actions}>
            <Button title="End trial now" variant="outline" size="md" loading={busy === 'trial'} onPress={() => run('trial', demo.expireTrialNow, 'The trial ended. It converts to a paid plan unless cancelled.')} />
            <Button title="Cancel auto-renew" variant="outline" size="md" loading={busy === 'cancel'} onPress={() => run('cancel', demo.cancelSubscription, 'Auto-renew is off. Access continues until the period ends.')} />
            <Button title="Reset store account" variant="outline" size="md" loading={busy === 'clear'} onPress={() => run('clear', demo.clearStoreAccount, 'Simulated purchases were cleared.')} />
          </View>
        ) : null}
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.sm },
  title: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  section: { marginTop: spacing.sm },
  chips: { gap: spacing.xs },
  actions: { gap: spacing.sm, marginTop: spacing.xs },
});
