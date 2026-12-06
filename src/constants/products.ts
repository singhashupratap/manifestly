import type { BillingPlan } from '@/types';
import { THEME_PACKS } from './backgrounds';

/**
 * Store configuration mirrored in the RevenueCat dashboard:
 *  - Entitlement `pro` attached to both subscription products.
 *  - Offering `default` with packages `$rc_monthly` and `$rc_annual`.
 *  - Both subscriptions carry a 7-day free-trial introductory offer in App Store Connect / Play Console.
 *  - Theme packs are non-consumable products (not attached to `pro`).
 */
export const PRO_ENTITLEMENT_ID = 'pro';
export const DEFAULT_OFFERING_ID = 'default';
export const TRIAL_LENGTH_DAYS = 7;
export const TRIAL_REMINDER_DAY = 5;

export const SUBSCRIPTION_PRODUCT_IDS: Record<BillingPlan, string> = {
  monthly: 'manifest_pro_monthly',
  yearly: 'manifest_pro_yearly',
};

export const THEME_PACK_PRODUCT_IDS = THEME_PACKS.map((p) => p.productId);

export interface PlanDisplay {
  plan: BillingPlan;
  title: string;
  priceString: string;
  /** Normalised monthly price string, e.g. "$3.33/mo". */
  perMonthString: string;
  /** Whole-number percentage saved versus 12× monthly; null for monthly. */
  savingsPercent: number | null;
  hasFreeTrial: boolean;
}

/** Shown in Demo Mode and as a fallback while store prices load. */
export const FALLBACK_PLANS: Record<BillingPlan, PlanDisplay> = {
  monthly: {
    plan: 'monthly',
    title: 'Monthly',
    priceString: '$7.99',
    perMonthString: '$7.99/mo',
    savingsPercent: null,
    hasFreeTrial: true,
  },
  yearly: {
    plan: 'yearly',
    title: 'Yearly',
    priceString: '$47.99',
    perMonthString: '$4.00/mo',
    savingsPercent: 50,
    hasFreeTrial: true,
  },
};
