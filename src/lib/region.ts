import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { zustandStorage } from './storage';

/** Device locale, e.g. "en-IN". Falls back to "en-US" where Intl is unavailable. */
export function deviceLocale(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale || 'en-US';
  } catch {
    return 'en-US';
  }
}

const TIMEZONE_REGIONS: Record<string, string> = {
  'Asia/Kolkata': 'IN',
  'Asia/Calcutta': 'IN',
  'Asia/Dubai': 'AE',
  'Asia/Riyadh': 'SA',
  'Asia/Singapore': 'SG',
  'Asia/Kuala_Lumpur': 'MY',
  'Asia/Jakarta': 'ID',
  'Asia/Manila': 'PH',
  'Asia/Karachi': 'PK',
  'Asia/Dhaka': 'BD',
  'Asia/Kathmandu': 'NP',
  'Asia/Colombo': 'LK',
  'Asia/Tokyo': 'JP',
  'Europe/London': 'GB',
  'Europe/Berlin': 'DE',
  'Europe/Paris': 'FR',
  'Europe/Madrid': 'ES',
  'Europe/Rome': 'IT',
  'Europe/Amsterdam': 'NL',
  'Europe/Lisbon': 'PT',
  'Europe/Dublin': 'IE',
  'Europe/Istanbul': 'TR',
  'America/Sao_Paulo': 'BR',
  'America/Mexico_City': 'MX',
  'America/Toronto': 'CA',
  'America/Vancouver': 'CA',
  'Australia/Sydney': 'AU',
  'Australia/Melbourne': 'AU',
  'Pacific/Auckland': 'NZ',
  'Africa/Johannesburg': 'ZA',
  'Africa/Lagos': 'NG',
};

function timeZoneRegion(): string | null {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return (tz && TIMEZONE_REGIONS[tz]) || null;
  } catch {
    return null;
  }
}

/**
 * Offline guess of the user's country. The time zone comes first: many people in India,
 * the Gulf and elsewhere keep their phone or laptop language on "English (US)", which
 * would otherwise show US dollar prices. Then the locale's region, else US.
 */
export function deviceRegion(): string {
  const tz = timeZoneRegion();
  if (tz) return tz;
  const match = /[-_]([A-Z]{2})\b/.exec(deviceLocale());
  return match ? match[1] : 'US';
}

interface RegionState {
  /** Developer override for previewing another country's prices; null = detected country. */
  override: string | null;
  /** Country from the user's internet connection (IP), refreshed weekly; null until known. */
  ipCountry: string | null;
  ipCheckedAt: number | null;
  setOverride(region: string | null): void;
}

export const useRegionStore = create<RegionState>()(
  persist(
    (set) => ({
      override: null,
      ipCountry: null,
      ipCheckedAt: null,
      setOverride: (override) => set({ override }),
    }),
    { name: 'region.v1', storage: zustandStorage },
  ),
);

/** The user's country: developer override, else IP country, else the device's guess. */
export function activeRegion(): string {
  const { override, ipCountry } = useRegionStore.getState();
  return override ?? ipCountry ?? deviceRegion();
}

/** Reactive version of `activeRegion` for components. */
export function useActiveRegion(): string {
  const override = useRegionStore((s) => s.override);
  const ipCountry = useRegionStore((s) => s.ipCountry);
  return override ?? ipCountry ?? deviceRegion();
}

const IP_REFRESH_MS = 7 * 24 * 60 * 60 * 1000;
const TIMEOUT_MS = 5000;

/**
 * Free, key-less IP-to-country lookups, tried in order. Each returns an ISO country code.
 * Only the request's IP address is seen by these services; nothing else is sent.
 */
const IP_LOOKUPS: { url: string; parse: (body: string) => string | null }[] = [
  { url: 'https://api.country.is/', parse: (b) => (JSON.parse(b) as { country?: string }).country ?? null },
  { url: 'https://ipapi.co/country/', parse: (b) => b.trim() },
  { url: 'https://www.cloudflare.com/cdn-cgi/trace', parse: (b) => /^loc=([A-Z]{2})$/m.exec(b)?.[1] ?? null },
];

async function fetchText(url: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json, text/plain' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Looks up the user's country from their IP address (at most once a week) and remembers it.
 * Resolves to the new country when it changed, else null. Never throws.
 */
export async function detectCountryFromIp(force = false): Promise<string | null> {
  const { ipCheckedAt, ipCountry } = useRegionStore.getState();
  if (!force && ipCheckedAt !== null && Date.now() - ipCheckedAt < IP_REFRESH_MS) return null;
  for (const lookup of IP_LOOKUPS) {
    try {
      const code = lookup.parse(await fetchText(lookup.url))?.toUpperCase() ?? null;
      if (!code || !/^[A-Z]{2}$/.test(code) || code === 'XX' || code === 'T1') continue;
      useRegionStore.setState({ ipCountry: code, ipCheckedAt: Date.now() });
      return code === ipCountry ? null : code;
    } catch {
      // Try the next service.
    }
  }
  return null; // Offline or all blocked: keep the last known country / device guess.
}
