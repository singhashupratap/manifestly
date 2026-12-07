import { useCallback, useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { type PlanDisplay } from '@/constants/products';
import { regionalCatalog } from '@/constants/regionalPricing';
import { deviceLocale, useActiveRegion } from '@/lib/region';
import { track } from '@/services/analytics';
import { haptic } from '@/services/haptics';
import { requestNotificationPermission, scheduleTrialReminder, syncReminders } from '@/services/notifications';
import { useSubscriptionStore } from '@/store/useSubscriptionStore';
import type { BillingPlan, ThemePackId } from '@/types';

/**
 * Shared purchase logic for the trial paywall, the dedicated paywall and the theme store.
 * Handles loading prices, store errors, haptics and the Day-5 trial reminder.
 */
export function usePurchaseFlow() {
  const catalog = useSubscriptionStore((s) => s.catalog);
  const isPurchasing = useSubscriptionStore((s) => s.isPurchasing);
  const [restoring, setRestoring] = useState(false);

  useEffect(() => {
    if (!catalog) {
      useSubscriptionStore
        .getState()
        .loadCatalog()
        .catch(() => undefined);
    }
  }, [catalog]);

  const region = useActiveRegion();
  const plans: Record<BillingPlan, PlanDisplay> = catalog?.plans ?? regionalCatalog(region, deviceLocale()).plans;
  const trialAvailable = plans.yearly.hasFreeTrial || plans.monthly.hasFreeTrial;

  /** Resolves true when the user now has Trial/Pro access. */
  const buyPlan = useCallback(async (plan: BillingPlan): Promise<boolean> => {
    const outcome = await useSubscriptionStore.getState().purchasePlan(plan);
    if (outcome.status === 'cancelled') return false;
    if (outcome.status === 'error') {
      haptic.error();
      track('purchase_failed', { plan, message: outcome.message.slice(0, 120) });
      Alert.alert('Purchase failed', outcome.message);
      return false;
    }
    if (outcome.snapshot.tier === 'free') {
      Alert.alert('Almost there', 'Your purchase is pending approval. Access will unlock as soon as it completes.');
      return false;
    }
    track('purchase_success', { plan, tier: outcome.snapshot.tier });
    haptic.success();
    if (outcome.snapshot.tier === 'trial') {
      // The trial paywall promises a Day-5 reminder, so ask for permission if we never did.
      await requestNotificationPermission().catch(() => undefined);
      await scheduleTrialReminder(outcome.snapshot.expiresAt).catch(() => undefined);
    }
    await syncReminders();
    return true;
  }, []);

  const buyThemePack = useCallback(async (packId: ThemePackId): Promise<boolean> => {
    const outcome = await useSubscriptionStore.getState().purchaseThemePack(packId);
    if (outcome.status === 'cancelled') return false;
    if (outcome.status === 'error') {
      haptic.error();
      Alert.alert('Purchase failed', outcome.message);
      return false;
    }
    const owned = outcome.snapshot.ownedPackIds.includes(packId);
    if (owned) {
      haptic.success();
      track('purchase_success', { pack: packId });
    } else Alert.alert('Almost there', 'Your purchase is pending approval. The theme will unlock once it completes.');
    return owned;
  }, []);

  const restore = useCallback(async () => {
    setRestoring(true);
    try {
      const outcome = await useSubscriptionStore.getState().restore();
      if (outcome.status === 'error') {
        Alert.alert('Restore failed', outcome.message);
        return false;
      }
      if (outcome.status !== 'success') return false;
      const { tier, ownedPackIds } = outcome.snapshot;
      if (tier !== 'free' || ownedPackIds.length > 0) {
        haptic.success();
        track('restore_success', { tier, packs: ownedPackIds.length });
        const parts = [tier !== 'free' ? 'your Pro subscription' : null, ownedPackIds.length ? `${ownedPackIds.length} theme pack(s)` : null]
          .filter(Boolean)
          .join(' and ');
        Alert.alert('Purchases restored', `We restored ${parts}.`);
        await syncReminders();
        return tier !== 'free';
      }
      Alert.alert('Nothing to restore', 'We could not find any previous purchases for this store account.');
      return false;
    } finally {
      setRestoring(false);
    }
  }, []);

  return { plans, trialAvailable, isPurchasing, restoring, buyPlan, buyThemePack, restore };
}
