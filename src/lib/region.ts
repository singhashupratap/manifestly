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

/** Best guess of the user's country: the locale's region, else the time zone, else US. */
export function deviceRegion(): string {
  const match = /[-_]([A-Z]{2})\b/.exec(deviceLocale());
  if (match) return match[1];
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && TIMEZONE_REGIONS[tz]) return TIMEZONE_REGIONS[tz];
  } catch {
    // ignore
  }
  return 'US';
}

interface RegionState {
  /** Developer override for previewing another country's prices; null = device country. */
  override: string | null;
  setOverride(region: string | null): void;
}

export const useRegionStore = create<RegionState>()(
  persist(
    (set) => ({
      override: null,
      setOverride: (override) => set({ override }),
    }),
    { name: 'region.v1', storage: zustandStorage },
  ),
);

/** Country used for fallback / Demo prices. */
export function activeRegion(): string {
  return useRegionStore.getState().override ?? deviceRegion();
}
