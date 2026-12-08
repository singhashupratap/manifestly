import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { config } from '@/lib/config';
import { zustandStorage } from '@/lib/storage';
import {
  EMPTY_SNAPSHOT,
  mockPurchases,
  purchases,
  type EntitlementSnapshot,
  type PurchaseOutcome,
  type StoreCatalog,
} from '@/services/purchases';
import type { BillingPlan, PlanTier, ThemePackId } from '@/types';

interface SubscriptionState {
  /** Last entitlement state reported by the store (cached for offline launches). */
  snapshot: EntitlementSnapshot;
  /** Developer testing switch: forces Free / Trial / Pro regardless of the store. */
  demoOverride: PlanTier | null;
  catalog: StoreCatalog | null;
  isInitialized: boolean;
  isPurchasing: boolean;

  initialize(appUserId: string | null): Promise<void>;
  loadCatalog(): Promise<StoreCatalog>;
  purchasePlan(plan: BillingPlan): Promise<PurchaseOutcome>;
  purchaseThemePack(packId: ThemePackId): Promise<PurchaseOutcome>;
  restore(): Promise<PurchaseOutcome>;
  identify(appUserId: string): Promise<void>;
  logOut(): Promise<void>;
  setDemoOverride(tier: PlanTier | null): void;
  applySnapshot(snapshot: EntitlementSnapshot): void;
  /** Demo-only helpers that drive the simulated store account. */
  demo: {
    cancelSubscription(): Promise<void>;
    expireTrialNow(): Promise<void>;
    clearStoreAccount(): Promise<void>;
  };
}

let unsubscribeStore: (() => void) | null = null;

export const useSubscriptionStore = create<SubscriptionState>()(
  persist(
    (set, get) => {
      const run = async (op: () => Promise<PurchaseOutcome>) => {
        if (get().isPurchasing) return { status: 'error', message: 'A purchase is already in progress.' } as const;
        set({ isPurchasing: true });
        try {
          const outcome = await op();
          if (outcome.status === 'success') set({ snapshot: outcome.snapshot });
          return outcome;
        } finally {
          set({ isPurchasing: false });
        }
      };

      return {
        snapshot: EMPTY_SNAPSHOT,
        demoOverride: null,
        catalog: null,
        isInitialized: false,
        isPurchasing: false,

        async initialize(appUserId) {
          try {
            const snapshot = await purchases.initialize(appUserId);
            set({ snapshot });
          } catch (e) {
            // Keep the cached snapshot so paying users are not locked out while offline.
            if (__DEV__) console.warn('[subscription] initialize failed', e);
          }
          unsubscribeStore?.();
          unsubscribeStore = purchases.onChange((snapshot) => set({ snapshot }));
          set({ isInitialized: true });
          get()
            .loadCatalog()
            .catch(() => undefined);
        },

        async loadCatalog() {
          const catalog = await purchases.getCatalog();
          set({ catalog });
          return catalog;
        },

        purchasePlan: (plan) => run(() => purchases.purchasePlan(plan)),
        purchaseThemePack: (packId) => run(() => purchases.purchaseThemePack(packId)),
        restore: () => run(() => purchases.restore()),

        async identify(appUserId) {
          try {
            set({ snapshot: await purchases.identify(appUserId) });
          } catch (e) {
            if (__DEV__) console.warn('[subscription] identify failed', e);
          }
        },

        async logOut() {
          try {
            set({ snapshot: await purchases.reset() });
          } catch (e) {
            if (__DEV__) console.warn('[subscription] logOut failed', e);
          }
        },

        setDemoOverride(tier) {
          set({ demoOverride: tier });
        },

        applySnapshot(snapshot) {
          set({ snapshot });
        },

        demo: {
          async cancelSubscription() {
            set({ snapshot: await mockPurchases.cancelSubscription() });
          },
          async expireTrialNow() {
            set({ snapshot: await mockPurchases.expireTrialNow() });
          },
          async clearStoreAccount() {
            set({ snapshot: await mockPurchases.clearLedger(), catalog: await mockPurchases.getCatalog() });
          },
        },
      };
    },
    {
      name: 'subscription.v1',
      version: 1,
      storage: zustandStorage,
      partialize: (s) => ({ snapshot: s.snapshot, demoOverride: s.demoOverride }),
    },
  ),
);

/** Effective plan used by every gate in the app. */
/** The demo override only counts where the switch exists (never in a store build). */
const demoOverrideOf = (s: SubscriptionState) => (isDemoToggleAvailable ? s.demoOverride : null);

export const selectTier = (s: SubscriptionState): PlanTier => demoOverrideOf(s) ?? s.snapshot.tier;

const NO_PACKS: ThemePackId[] = [];

/** Stable empty array keeps React selectors from re-rendering in a loop. */
export const selectOwnedPacks = (s: SubscriptionState): ThemePackId[] =>
  demoOverrideOf(s) === 'free' ? NO_PACKS : s.snapshot.ownedPackIds;

/** Non-reactive read for store actions and services. */
export const getTier = (): PlanTier => selectTier(useSubscriptionStore.getState());
export const getOwnedPacks = (): ThemePackId[] => selectOwnedPacks(useSubscriptionStore.getState());

/** The Free/Trial/Pro switch is shown in Demo Mode and in development builds, never in store builds. */
export const isDemoToggleAvailable = __DEV__ || (config.useMockPurchases && !config.storeBuild);
