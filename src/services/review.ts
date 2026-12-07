import { Linking, Platform } from 'react-native';
import Constants from 'expo-constants';
import * as StoreReview from 'expo-store-review';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { config } from '@/lib/config';
import { zustandStorage } from '@/lib/storage';
import { useProgressStore } from '@/store/useProgressStore';

/**
 * Asks for an App Store / Play rating only at happy moments (ritual done, streak milestone,
 * chant target reached), and only from people who use the app: at least 3 active days,
 * 3+ days after install, at most once every 120 days and 3 times a year (Apple shows the
 * native prompt at most 3 times a year anyway). Never right after a paywall.
 *
 * Everyone gets the same native prompt — no "Do you like us?" pre-question that sends only
 * happy users to the store (review gating is against App Store and Google Play policy).
 * Unhappy users are served by the always-visible "Send feedback" in Profile instead.
 */

export type ReviewMoment = 'ritualComplete' | 'streakMilestone' | 'chantTarget' | 'mindMovie';

const DAY = 24 * 60 * 60 * 1000;
const MIN_ACTIVE_DAYS = 3;
const MIN_DAYS_SINCE_INSTALL = 3;
const COOLDOWN_DAYS = 120;
const MAX_ASKS_PER_YEAR = 3;
const QUIET_AFTER_PAYWALL_MS = 10 * 60 * 1000;
/** Let the celebration land before the system sheet appears. */
const PROMPT_DELAY_MS = 1800;

interface ReviewState {
  firstOpenAt: number | null;
  askedAt: number[];
  lastPaywallAt: number | null;
}

export const useReviewStore = create<ReviewState>()(
  persist(() => ({ firstOpenAt: null, askedAt: [], lastPaywallAt: null }) as ReviewState, {
    name: 'review.v1',
    version: 1,
    storage: zustandStorage,
  }),
);

/** Call once per launch. */
export function noteAppOpened() {
  if (useReviewStore.getState().firstOpenAt === null) useReviewStore.setState({ firstOpenAt: Date.now() });
}

/** Call whenever a paywall is shown, so the rating prompt never follows a sales pitch. */
export function notePaywallShown() {
  useReviewStore.setState({ lastPaywallAt: Date.now() });
}

export function isGoodMomentToAsk(now = Date.now()): boolean {
  const { firstOpenAt, askedAt, lastPaywallAt } = useReviewStore.getState();
  if (firstOpenAt === null || now - firstOpenAt < MIN_DAYS_SINCE_INSTALL * DAY) return false;
  if (lastPaywallAt !== null && now - lastPaywallAt < QUIET_AFTER_PAYWALL_MS) return false;
  const activeDays = Object.values(useProgressStore.getState().history).filter((n) => n > 0).length;
  if (activeDays < MIN_ACTIVE_DAYS) return false;
  const last = askedAt[askedAt.length - 1];
  if (last !== undefined && now - last < COOLDOWN_DAYS * DAY) return false;
  return askedAt.filter((t) => now - t < 365 * DAY).length < MAX_ASKS_PER_YEAR;
}

/** Shows the native rating sheet if this is a good moment. Safe to call often. */
export function maybeAskForReview(_moment: ReviewMoment) {
  if (Platform.OS === 'web' || !isGoodMomentToAsk()) return;
  useReviewStore.setState((s) => ({ askedAt: [...s.askedAt, Date.now()].slice(-6) }));
  setTimeout(() => {
    void StoreReview.isAvailableAsync()
      .then((ok) => (ok ? StoreReview.requestReview() : undefined))
      .catch(() => undefined);
  }, PROMPT_DELAY_MS);
}

/** Profile → "Rate <app name>": opens the store's review page (the user asked, so no limits). */
export async function openStoreReviewPage() {
  const androidPackage = Constants.expoConfig?.android?.package;
  const url =
    Platform.OS === 'ios'
      ? config.appStoreId
        ? `itms-apps://itunes.apple.com/app/id${config.appStoreId}?action=write-review`
        : null
      : Platform.OS === 'android' && androidPackage
        ? `market://details?id=${androidPackage}`
        : null;
  if (url && (await Linking.canOpenURL(url).catch(() => false))) {
    await Linking.openURL(url).catch(() => undefined);
    return;
  }
  // Not published yet (no store id): fall back to the in-app prompt where available.
  if (await StoreReview.isAvailableAsync().catch(() => false)) await StoreReview.requestReview().catch(() => undefined);
}
