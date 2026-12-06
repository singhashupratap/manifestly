import type { BillingPlan, ThemePackId } from '@/types';
import { THEME_PACKS } from './backgrounds';
import type { PlanDisplay } from './products';

/**
 * Local prices per country, shown in Demo Mode and while store prices load.
 *
 * In production the App Store / Play Store send the real local price for the user's
 * country through RevenueCat, so these only need to roughly match the price tiers you
 * pick in App Store Connect and the Play Console.
 */
export interface RegionPrice {
  /** Display name for the developer picker. */
  name: string;
  flag: string;
  currency: string;
  monthly: number;
  yearly: number;
  pack: number;
}

const EURO = { currency: 'EUR', monthly: 7.99, yearly: 44.99, pack: 1.99 };

export const REGION_PRICES: Record<string, RegionPrice> = {
  US: { name: 'United States', flag: '🇺🇸', currency: 'USD', monthly: 7.99, yearly: 47.99, pack: 1.99 },
  IN: { name: 'India', flag: '🇮🇳', currency: 'INR', monthly: 299, yearly: 1799, pack: 99 },
  GB: { name: 'United Kingdom', flag: '🇬🇧', currency: 'GBP', monthly: 6.99, yearly: 39.99, pack: 1.79 },
  DE: { name: 'Germany', flag: '🇩🇪', ...EURO },
  FR: { name: 'France', flag: '🇫🇷', ...EURO },
  ES: { name: 'Spain', flag: '🇪🇸', ...EURO },
  IT: { name: 'Italy', flag: '🇮🇹', ...EURO },
  NL: { name: 'Netherlands', flag: '🇳🇱', ...EURO },
  PT: { name: 'Portugal', flag: '🇵🇹', ...EURO },
  IE: { name: 'Ireland', flag: '🇮🇪', ...EURO },
  CA: { name: 'Canada', flag: '🇨🇦', currency: 'CAD', monthly: 10.99, yearly: 64.99, pack: 2.79 },
  AU: { name: 'Australia', flag: '🇦🇺', currency: 'AUD', monthly: 12.99, yearly: 74.99, pack: 2.99 },
  NZ: { name: 'New Zealand', flag: '🇳🇿', currency: 'NZD', monthly: 13.99, yearly: 79.99, pack: 3.49 },
  AE: { name: 'UAE', flag: '🇦🇪', currency: 'AED', monthly: 29.99, yearly: 179.99, pack: 7.99 },
  SA: { name: 'Saudi Arabia', flag: '🇸🇦', currency: 'SAR', monthly: 29.99, yearly: 179.99, pack: 7.99 },
  SG: { name: 'Singapore', flag: '🇸🇬', currency: 'SGD', monthly: 10.98, yearly: 64.98, pack: 2.98 },
  MY: { name: 'Malaysia', flag: '🇲🇾', currency: 'MYR', monthly: 24.9, yearly: 149.9, pack: 5.9 },
  ID: { name: 'Indonesia', flag: '🇮🇩', currency: 'IDR', monthly: 59000, yearly: 349000, pack: 15000 },
  PH: { name: 'Philippines', flag: '🇵🇭', currency: 'PHP', monthly: 299, yearly: 1790, pack: 85 },
  PK: { name: 'Pakistan', flag: '🇵🇰', currency: 'PKR', monthly: 1100, yearly: 6500, pack: 300 },
  BD: { name: 'Bangladesh', flag: '🇧🇩', currency: 'BDT', monthly: 450, yearly: 2700, pack: 120 },
  NP: { name: 'Nepal', flag: '🇳🇵', currency: 'USD', monthly: 2.99, yearly: 17.99, pack: 0.99 },
  LK: { name: 'Sri Lanka', flag: '🇱🇰', currency: 'USD', monthly: 2.99, yearly: 17.99, pack: 0.99 },
  BR: { name: 'Brazil', flag: '🇧🇷', currency: 'BRL', monthly: 29.9, yearly: 179.9, pack: 7.9 },
  MX: { name: 'Mexico', flag: '🇲🇽', currency: 'MXN', monthly: 129, yearly: 749, pack: 35 },
  JP: { name: 'Japan', flag: '🇯🇵', currency: 'JPY', monthly: 1200, yearly: 6800, pack: 300 },
  ZA: { name: 'South Africa', flag: '🇿🇦', currency: 'ZAR', monthly: 99.99, yearly: 599.99, pack: 29.99 },
  NG: { name: 'Nigeria', flag: '🇳🇬', currency: 'NGN', monthly: 4900, yearly: 29000, pack: 1200 },
  TR: { name: 'Türkiye', flag: '🇹🇷', currency: 'TRY', monthly: 199.99, yearly: 1199.99, pack: 49.99 },
};

const EUROZONE = ['AT', 'BE', 'CY', 'EE', 'FI', 'GR', 'HR', 'LT', 'LU', 'LV', 'MT', 'SI', 'SK'];

export const DEFAULT_REGION = 'US';

/** Price table for a country; Eurozone countries without an entry share the euro tier. */
export function regionPrice(region: string): RegionPrice {
  const hit = REGION_PRICES[region];
  if (hit) return hit;
  if (EUROZONE.includes(region)) return { name: region, flag: '🇪🇺', ...EURO };
  return REGION_PRICES[DEFAULT_REGION];
}

export function formatMoney(amount: number, currency: string, locale?: string): string {
  try {
    const whole = Number.isInteger(amount) && amount >= 100;
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: whole ? 0 : 2,
      maximumFractionDigits: whole ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

/** Plan cards and pack prices for a country (fallback / Demo Mode). */
export function regionalCatalog(region: string, locale?: string, hasFreeTrial = true) {
  const p = regionPrice(region);
  const fmt = (n: number) => formatMoney(n, p.currency, locale);
  const perMonth = p.yearly / 12;
  const plans: Record<BillingPlan, PlanDisplay> = {
    monthly: {
      plan: 'monthly',
      title: 'Monthly',
      priceString: fmt(p.monthly),
      perMonthString: `${fmt(p.monthly)}/mo`,
      savingsPercent: null,
      hasFreeTrial,
    },
    yearly: {
      plan: 'yearly',
      title: 'Yearly',
      priceString: fmt(p.yearly),
      perMonthString: `${fmt(p.monthly >= 100 ? Math.round(perMonth) : Math.round(perMonth * 100) / 100)}/mo`,
      savingsPercent: Math.max(0, Math.round((1 - p.yearly / (p.monthly * 12)) * 100)),
      hasFreeTrial,
    },
  };
  const packPrices = Object.fromEntries(THEME_PACKS.map((t) => [t.id, fmt(p.pack)])) as Record<ThemePackId, string>;
  return { plans, packPrices };
}
