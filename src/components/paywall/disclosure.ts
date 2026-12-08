import { Platform } from 'react-native';
import type { PlanDisplay } from '@/constants/products';
import { TRIAL_LENGTH_DAYS } from '@/constants/products';

/** Auto-renewal disclosure required next to the purchase button (App Store 3.1.2 / Play policy). */
export function subscriptionDisclosure(plan: PlanDisplay): string {
  const period = plan.plan === 'yearly' ? 'year' : 'month';
  const account = Platform.OS === 'ios' ? 'Apple ID' : 'Google Play';
  const renew =
    'Subscription renews automatically unless cancelled at least 24 hours before the end of the current period. Manage or cancel anytime in your store account settings.';
  return plan.hasFreeTrial
    ? `${TRIAL_LENGTH_DAYS} days free, then ${plan.priceString}/${period}. Payment is charged to your ${account} account when the trial ends. ${renew}`
    : `${plan.priceString}/${period}, charged to your ${account} account at confirmation. ${renew}`;
}

/** Short reassurance shown right under the trial button (only true when a free trial applies). */
export function trialReassurance(plan: PlanDisplay): string | null {
  return plan.hasFreeTrial ? '✓ No payment today  ·  ✓ Cancel anytime' : null;
}
