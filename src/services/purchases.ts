import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import Purchases, {
  LOG_LEVEL,
  PRODUCT_CATEGORY,
  type CustomerInfo,
  type CustomerInfoUpdateListener,
  type PurchasesError,
  type PurchasesPackage,
  type PurchasesStoreProduct,
} from 'react-native-purchases';
import { getPackByProductId, getThemePack } from '@/constants/backgrounds';
import {
  DEFAULT_OFFERING_ID,
  PRO_ENTITLEMENT_ID,
  SUBSCRIPTION_PRODUCT_IDS,
  THEME_PACK_PRODUCT_IDS,
  TRIAL_LENGTH_DAYS,
  type PlanDisplay,
} from '@/constants/products';
import { config } from '@/lib/config';
import type { BillingPlan, PlanTier, ThemePackId } from '@/types';
import { regionalCatalog } from '@/constants/regionalPricing';
import { activeRegion, deviceLocale } from '@/lib/region';

// ─── Public contract ────────────────────────────────────────────────────────────

export interface EntitlementSnapshot {
  tier: PlanTier;
  activePlan: BillingPlan | null;
  /** ISO date the trial ends / subscription renews or lapses. */
  expiresAt: string | null;
  willRenew: boolean;
  ownedPackIds: ThemePackId[];
  managementUrl: string | null;
}

export type PurchaseOutcome =
  | { status: 'success'; snapshot: EntitlementSnapshot }
  | { status: 'cancelled' }
  | { status: 'error'; message: string };

export interface StoreCatalog {
  plans: Record<BillingPlan, PlanDisplay>;
  packPrices: Record<ThemePackId, string>;
}

export interface PurchasesService {
  readonly mode: 'revenuecat' | 'mock';
  initialize(appUserId: string | null): Promise<EntitlementSnapshot>;
  getCatalog(): Promise<StoreCatalog>;
  purchasePlan(plan: BillingPlan): Promise<PurchaseOutcome>;
  purchaseThemePack(packId: ThemePackId): Promise<PurchaseOutcome>;
  restore(): Promise<PurchaseOutcome>;
  refresh(): Promise<EntitlementSnapshot>;
  identify(appUserId: string): Promise<EntitlementSnapshot>;
  reset(): Promise<EntitlementSnapshot>;
  /** Subscribes to entitlement changes pushed by the store. Returns an unsubscribe function. */
  onChange(listener: (snapshot: EntitlementSnapshot) => void): () => void;
}

export const EMPTY_SNAPSHOT: EntitlementSnapshot = {
  tier: 'free',
  activePlan: null,
  expiresAt: null,
  willRenew: false,
  ownedPackIds: [],
  managementUrl: null,
};

export const STORE_SUBSCRIPTIONS_URL = Platform.select({
  ios: 'https://apps.apple.com/account/subscriptions',
  default: 'https://play.google.com/store/account/subscriptions',
});

const errorMessage = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Please try again.');

// ─── RevenueCat implementation ─────────────────────────────────────────────────

function planFromProductId(productId: string | undefined): BillingPlan | null {
  if (!productId) return null;
  // Play Store identifiers look like `manifest_pro_yearly:yearly-base`; match on the prefix.
  const base = productId.split(':')[0];
  if (base === SUBSCRIPTION_PRODUCT_IDS.yearly) return 'yearly';
  if (base === SUBSCRIPTION_PRODUCT_IDS.monthly) return 'monthly';
  return null;
}

function snapshotFromCustomerInfo(info: CustomerInfo): EntitlementSnapshot {
  const pro = info.entitlements.active[PRO_ENTITLEMENT_ID];
  const ownedPackIds = new Set<ThemePackId>();
  for (const productId of info.allPurchasedProductIdentifiers) {
    const pack = getPackByProductId(productId);
    if (pack) ownedPackIds.add(pack.id);
  }
  for (const tx of info.nonSubscriptionTransactions) {
    const pack = getPackByProductId(tx.productIdentifier);
    if (pack) ownedPackIds.add(pack.id);
  }
  return {
    tier: pro ? (pro.periodType === 'TRIAL' ? 'trial' : 'pro') : 'free',
    activePlan: pro ? planFromProductId(pro.productIdentifier) : null,
    expiresAt: pro?.expirationDate ?? null,
    willRenew: pro?.willRenew ?? false,
    ownedPackIds: [...ownedPackIds],
    managementUrl: info.managementURL,
  };
}

function hasFreeTrial(product: PurchasesStoreProduct): boolean {
  if (Platform.OS === 'android') return product.defaultOption?.freePhase != null;
  return product.introPrice != null && product.introPrice.price === 0;
}

function planDisplay(plan: BillingPlan, product: PurchasesStoreProduct, monthly: PurchasesStoreProduct | null): PlanDisplay {
  let savingsPercent: number | null = null;
  if (plan === 'yearly' && monthly && monthly.price > 0) {
    savingsPercent = Math.max(0, Math.round((1 - product.price / (monthly.price * 12)) * 100));
  }
  return {
    plan,
    title: plan === 'yearly' ? 'Yearly' : 'Monthly',
    priceString: product.priceString,
    perMonthString: `${product.pricePerMonthString ?? product.priceString}/mo`,
    savingsPercent,
    hasFreeTrial: hasFreeTrial(product),
  };
}

function isCancelled(e: unknown): boolean {
  const err = e as Partial<PurchasesError> | undefined;
  return err?.code === Purchases.PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR || err?.userCancelled === true;
}

class RevenueCatPurchasesService implements PurchasesService {
  readonly mode = 'revenuecat' as const;
  private configured = false;
  private packages: Partial<Record<BillingPlan, PurchasesPackage>> = {};
  private packProducts: Partial<Record<ThemePackId, PurchasesStoreProduct>> = {};

  constructor(private readonly apiKey: string) {}

  async initialize(appUserId: string | null) {
    if (!this.configured) {
      if (__DEV__) await Purchases.setLogLevel(LOG_LEVEL.WARN);
      Purchases.configure({ apiKey: this.apiKey, appUserID: appUserId ?? undefined });
      this.configured = true;
    }
    return this.refresh();
  }

  async refresh() {
    return snapshotFromCustomerInfo(await Purchases.getCustomerInfo());
  }

  async getCatalog(): Promise<StoreCatalog> {
    const offerings = await Purchases.getOfferings();
    const offering = offerings.all[DEFAULT_OFFERING_ID] ?? offerings.current;
    const monthlyPkg =
      offering?.monthly ??
      offering?.availablePackages.find((p) => planFromProductId(p.product.identifier) === 'monthly') ??
      undefined;
    const yearlyPkg =
      offering?.annual ??
      offering?.availablePackages.find((p) => planFromProductId(p.product.identifier) === 'yearly') ??
      undefined;
    this.packages = { monthly: monthlyPkg, yearly: yearlyPkg };

    const packPrices = regionalCatalog(activeRegion(), deviceLocale()).packPrices;
    try {
      const products = await Purchases.getProducts(THEME_PACK_PRODUCT_IDS, PRODUCT_CATEGORY.NON_SUBSCRIPTION);
      for (const product of products) {
        const pack = getPackByProductId(product.identifier);
        if (pack) {
          this.packProducts[pack.id] = product;
          packPrices[pack.id] = product.priceString;
        }
      }
    } catch (e) {
      if (__DEV__) console.warn('[purchases] theme pack products unavailable', e);
    }

    return {
      plans: {
        monthly: monthlyPkg ? planDisplay('monthly', monthlyPkg.product, null) : regionalCatalog(activeRegion(), deviceLocale()).plans.monthly,
        yearly: yearlyPkg
          ? planDisplay('yearly', yearlyPkg.product, monthlyPkg?.product ?? null)
          : regionalCatalog(activeRegion(), deviceLocale()).plans.yearly,
      },
      packPrices,
    };
  }

  async purchasePlan(plan: BillingPlan): Promise<PurchaseOutcome> {
    try {
      if (!this.packages[plan]) await this.getCatalog();
      const pkg = this.packages[plan];
      if (!pkg) return { status: 'error', message: 'This plan is not available right now. Please try again later.' };
      const { customerInfo } = await Purchases.purchasePackage(pkg);
      return { status: 'success', snapshot: snapshotFromCustomerInfo(customerInfo) };
    } catch (e) {
      return isCancelled(e) ? { status: 'cancelled' } : { status: 'error', message: errorMessage(e) };
    }
  }

  async purchaseThemePack(packId: ThemePackId): Promise<PurchaseOutcome> {
    try {
      if (!this.packProducts[packId]) await this.getCatalog();
      const product = this.packProducts[packId];
      if (!product) return { status: 'error', message: `${getThemePack(packId).name} is not available right now.` };
      const { customerInfo } = await Purchases.purchaseStoreProduct(product);
      return { status: 'success', snapshot: snapshotFromCustomerInfo(customerInfo) };
    } catch (e) {
      return isCancelled(e) ? { status: 'cancelled' } : { status: 'error', message: errorMessage(e) };
    }
  }

  async restore(): Promise<PurchaseOutcome> {
    try {
      return { status: 'success', snapshot: snapshotFromCustomerInfo(await Purchases.restorePurchases()) };
    } catch (e) {
      return { status: 'error', message: errorMessage(e) };
    }
  }

  async identify(appUserId: string) {
    const { customerInfo } = await Purchases.logIn(appUserId);
    return snapshotFromCustomerInfo(customerInfo);
  }

  async reset() {
    if (await Purchases.isAnonymous()) return this.refresh();
    return snapshotFromCustomerInfo(await Purchases.logOut());
  }

  onChange(listener: (snapshot: EntitlementSnapshot) => void) {
    const handler: CustomerInfoUpdateListener = (info) => listener(snapshotFromCustomerInfo(info));
    Purchases.addCustomerInfoUpdateListener(handler);
    return () => {
      Purchases.removeCustomerInfoUpdateListener(handler);
    };
  }
}

// ─── Mock implementation (Demo Mode / Expo Go) ────────────────────────────────

/**
 * A simulated store account persisted on device, so the full trial → paid → restore lifecycle
 * can be tested without App Store / Play builds. Like a real store account, the ledger
 * survives "Delete Account" and is only recovered through "Restore Purchases".
 */
interface MockLedger {
  subscription: {
    plan: BillingPlan;
    startedAt: string;
    trialEndsAt: string | null;
    cancelled: boolean;
  } | null;
  hasUsedTrial: boolean;
  packs: ThemePackId[];
}

const LEDGER_KEY = 'mock-store-ledger.v1';
const EMPTY_LEDGER: MockLedger = { subscription: null, hasUsedTrial: false, packs: [] };
const DAY_MS = 86_400_000;
const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

function periodEnd(startedAt: string, plan: BillingPlan, now: number): string {
  const start = new Date(startedAt);
  const end = new Date(start);
  // Roll the renewal date forward until it is in the future, as an auto-renewing sub would.
  while (end.getTime() <= now) {
    if (plan === 'yearly') end.setFullYear(end.getFullYear() + 1);
    else end.setMonth(end.getMonth() + 1);
  }
  return end.toISOString();
}

/** A store build without RevenueCat keys must never hand out Pro for free. */
const STORE_NOT_READY: PurchaseOutcome = {
  status: 'error',
  message: 'Purchases are not available right now. Please try again later.',
};

class MockPurchasesService implements PurchasesService {
  readonly mode = 'mock' as const;
  private listeners = new Set<(s: EntitlementSnapshot) => void>();

  private async load(): Promise<MockLedger> {
    // A store build ignores anything "bought" in a demo build installed earlier on this phone.
    if (config.storeBuild) return { ...EMPTY_LEDGER };
    const raw = await AsyncStorage.getItem(LEDGER_KEY);
    if (!raw) return { ...EMPTY_LEDGER };
    try {
      return { ...EMPTY_LEDGER, ...(JSON.parse(raw) as MockLedger) };
    } catch {
      return { ...EMPTY_LEDGER };
    }
  }

  private async save(ledger: MockLedger) {
    await AsyncStorage.setItem(LEDGER_KEY, JSON.stringify(ledger));
    const snapshot = this.toSnapshot(ledger);
    this.listeners.forEach((l) => l(snapshot));
    return snapshot;
  }

  private toSnapshot(ledger: MockLedger, now = Date.now()): EntitlementSnapshot {
    const sub = ledger.subscription;
    const base = { ...EMPTY_SNAPSHOT, ownedPackIds: [...ledger.packs], managementUrl: STORE_SUBSCRIPTIONS_URL };
    if (!sub) return base;
    const trialEnd = sub.trialEndsAt ? new Date(sub.trialEndsAt).getTime() : null;
    if (trialEnd !== null && now < trialEnd) {
      return { ...base, tier: 'trial', activePlan: sub.plan, expiresAt: sub.trialEndsAt, willRenew: !sub.cancelled };
    }
    if (sub.cancelled) return base; // Cancelled before conversion: access ended with the trial.
    const paidFrom = sub.trialEndsAt ?? sub.startedAt;
    return { ...base, tier: 'pro', activePlan: sub.plan, expiresAt: periodEnd(paidFrom, sub.plan, now), willRenew: true };
  }

  async initialize() {
    return this.refresh();
  }

  async refresh() {
    return this.toSnapshot(await this.load());
  }

  async getCatalog(): Promise<StoreCatalog> {
    const ledger = await this.load();
    const trial = !ledger.hasUsedTrial;
    return {
      // Demo store: local prices for the user's country (the real stores do this themselves).
      ...regionalCatalog(activeRegion(), deviceLocale(), trial),
    };
  }

  async purchasePlan(plan: BillingPlan): Promise<PurchaseOutcome> {
    if (config.storeBuild) return STORE_NOT_READY;
    await delay(700);
    const ledger = await this.load();
    const now = new Date();
    const withTrial = !ledger.hasUsedTrial;
    ledger.subscription = {
      plan,
      startedAt: now.toISOString(),
      trialEndsAt: withTrial ? new Date(now.getTime() + TRIAL_LENGTH_DAYS * DAY_MS).toISOString() : null,
      cancelled: false,
    };
    ledger.hasUsedTrial = true;
    return { status: 'success', snapshot: await this.save(ledger) };
  }

  async purchaseThemePack(packId: ThemePackId): Promise<PurchaseOutcome> {
    if (config.storeBuild) return STORE_NOT_READY;
    await delay(600);
    const ledger = await this.load();
    if (!ledger.packs.includes(packId)) ledger.packs.push(packId);
    return { status: 'success', snapshot: await this.save(ledger) };
  }

  async restore(): Promise<PurchaseOutcome> {
    if (config.storeBuild) return STORE_NOT_READY;
    await delay(500);
    return { status: 'success', snapshot: await this.refresh() };
  }

  async identify() {
    return this.refresh();
  }

  async reset() {
    return this.refresh();
  }

  /** Demo-only: simulates cancelling auto-renew from the store's subscription settings. */
  async cancelSubscription(): Promise<EntitlementSnapshot> {
    const ledger = await this.load();
    if (ledger.subscription) ledger.subscription.cancelled = true;
    return this.save(ledger);
  }

  /** Demo-only: wipes the simulated store account (as if testing on a fresh Apple/Google ID). */
  async clearLedger(): Promise<EntitlementSnapshot> {
    return this.save({ ...EMPTY_LEDGER });
  }

  /** Demo-only: moves the trial end into the past to test trial → paid conversion instantly. */
  async expireTrialNow(): Promise<EntitlementSnapshot> {
    const ledger = await this.load();
    if (ledger.subscription?.trialEndsAt) {
      ledger.subscription.trialEndsAt = new Date(Date.now() - 1000).toISOString();
    }
    return this.save(ledger);
  }

  onChange(listener: (snapshot: EntitlementSnapshot) => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

// ─── Singleton ─────────────────────────────────────────────────────────────────

export const mockPurchases = new MockPurchasesService();

export const purchases: PurchasesService =
  config.useMockPurchases || !config.revenueCatApiKey
    ? mockPurchases
    : new RevenueCatPurchasesService(config.revenueCatApiKey);
