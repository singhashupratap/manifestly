import type {
  AffirmationCategoryId,
  BackgroundTheme,
  GateResult,
  JournalEntry,
  Meditation,
  PlanTier,
  Soundscape,
  ThemePackId,
} from '@/types';
import { addDays, toDayKey } from '@/lib/dates';

/**
 * FREEMIUM GATING MATRIX — the single source of truth.
 *
 * | Feature                | Free                     | Trial / Pro                         |
 * |------------------------|--------------------------|-------------------------------------|
 * | Affirmation categories | 1 (`everyday`)           | All                                 |
 * | Daily reminders        | 1 per day                | Unlimited custom schedule           |
 * | Backgrounds            | 5 free (+ bought packs)  | All premium                         |
 * | Own-voice recordings   | Max 3, 2 free beds       | Unlimited + frequency library + timer |
 * | Guided meditations     | 3 starters, streaming    | Full library + offline downloads    |
 * | Vision board           | 1 board, max 5 photos    | Unlimited boards + Mind Movie       |
 * | Journal                | Last 7 days history      | Unlimited history + streak insights |
 */
export const FREE_LIMITS = {
  freeCategoryIds: ['everyday'] as readonly AffirmationCategoryId[],
  maxReminders: 1,
  maxRecordings: 3,
  maxBoards: 1,
  maxPhotosPerBoard: 5,
  journalHistoryDays: 7,
} as const;

const ALLOWED: GateResult = { allowed: true };

/** Trial and Pro carry identical entitlements. */
export function hasPro(tier: PlanTier): boolean {
  return tier === 'pro' || tier === 'trial';
}

export function canUseCategory(tier: PlanTier, category: AffirmationCategoryId): GateResult {
  if (hasPro(tier) || FREE_LIMITS.freeCategoryIds.includes(category)) return ALLOWED;
  return { allowed: false, reason: 'category' };
}

export function canAddReminder(tier: PlanTier, currentCount: number): GateResult {
  if (hasPro(tier) || currentCount < FREE_LIMITS.maxReminders) return ALLOWED;
  return { allowed: false, reason: 'reminderLimit' };
}

export function canUseTheme(tier: PlanTier, theme: BackgroundTheme, ownedPacks: readonly ThemePackId[]): GateResult {
  if (theme.tier === 'free' || hasPro(tier)) return ALLOWED;
  if (theme.packId && ownedPacks.includes(theme.packId)) return ALLOWED;
  return { allowed: false, reason: 'premiumTheme' };
}

export function canAddRecording(tier: PlanTier, currentCount: number): GateResult {
  if (hasPro(tier) || currentCount < FREE_LIMITS.maxRecordings) return ALLOWED;
  return { allowed: false, reason: 'recordingLimit' };
}

export function canUseSoundscape(tier: PlanTier, soundscape: Soundscape): GateResult {
  if (soundscape.isFree || hasPro(tier)) return ALLOWED;
  return { allowed: false, reason: 'frequencyLibrary' };
}

export function canUseSleepTimer(tier: PlanTier): GateResult {
  return hasPro(tier) ? ALLOWED : { allowed: false, reason: 'sleepTimer' };
}

export function canPlayMeditation(tier: PlanTier, meditation: Meditation): GateResult {
  if (meditation.isFree || hasPro(tier)) return ALLOWED;
  return { allowed: false, reason: 'meditation' };
}

export function canDownloadMeditation(tier: PlanTier): GateResult {
  return hasPro(tier) ? ALLOWED : { allowed: false, reason: 'offlineDownload' };
}

export function canAddBoard(tier: PlanTier, currentBoards: number): GateResult {
  if (hasPro(tier) || currentBoards < FREE_LIMITS.maxBoards) return ALLOWED;
  return { allowed: false, reason: 'boardLimit' };
}

export function canAddPhoto(tier: PlanTier, photosOnBoard: number): GateResult {
  if (hasPro(tier) || photosOnBoard < FREE_LIMITS.maxPhotosPerBoard) return ALLOWED;
  return { allowed: false, reason: 'photoLimit' };
}

/** How many more photos a free user may pick in one go (for the picker's selectionLimit). */
export function remainingPhotoSlots(tier: PlanTier, photosOnBoard: number): number {
  if (hasPro(tier)) return Number.POSITIVE_INFINITY;
  return Math.max(0, FREE_LIMITS.maxPhotosPerBoard - photosOnBoard);
}

export function canPlayMindMovie(tier: PlanTier): GateResult {
  return hasPro(tier) ? ALLOWED : { allowed: false, reason: 'mindMovie' };
}

export function canViewStreakInsights(tier: PlanTier): GateResult {
  return hasPro(tier) ? ALLOWED : { allowed: false, reason: 'streakInsights' };
}

/** Earliest journal day a free user can see (inclusive). Entries are kept, only hidden. */
export function journalHistoryCutoff(today: string = toDayKey()): string {
  return addDays(today, -(FREE_LIMITS.journalHistoryDays - 1));
}

export function canViewJournalDay(tier: PlanTier, day: string, today: string = toDayKey()): GateResult {
  if (hasPro(tier) || day >= journalHistoryCutoff(today)) return ALLOWED;
  return { allowed: false, reason: 'journalHistory' };
}

/** Splits journal entries into what the plan may show and how many older ones are locked. */
export function partitionJournal(
  tier: PlanTier,
  entries: JournalEntry[],
  today: string = toDayKey(),
): { visible: JournalEntry[]; lockedCount: number } {
  const sorted = [...entries].sort((a, b) => (a.date < b.date ? 1 : -1));
  if (hasPro(tier)) return { visible: sorted, lockedCount: 0 };
  const cutoff = journalHistoryCutoff(today);
  const visible = sorted.filter((e) => e.date >= cutoff);
  return { visible, lockedCount: sorted.length - visible.length };
}

/** Human-readable rows for the Free vs Pro comparison table on the paywall. */
export const COMPARISON_ROWS: { label: string; free: string; pro: string }[] = [
  { label: 'Affirmation categories', free: '1 basic', pro: 'All 8' },
  { label: 'Daily reminders', free: '1 per day', pro: 'Unlimited' },
  { label: 'Background themes', free: '5 free', pro: 'All premium' },
  { label: 'Own-voice recordings', free: 'Up to 3', pro: 'Unlimited' },
  { label: 'Frequency library & sleep timer', free: '—', pro: '✓' },
  { label: 'Guided meditations', free: '3 starters', pro: 'Full library' },
  { label: 'Offline downloads', free: '—', pro: '✓' },
  { label: 'Vision boards', free: '1 board · 5 photos', pro: 'Unlimited' },
  { label: '1-Tap Mind Movie', free: '—', pro: '✓' },
  { label: 'Journal history', free: 'Last 7 days', pro: 'Unlimited + insights' },
];

/** Paywall headline per trigger, so the upsell speaks to what the user just tried. */
export const PAYWALL_COPY: Record<import('@/types').PaywallReason, { title: string; subtitle: string }> = {
  onboarding: { title: 'Unlock Your Full Manifestation Ritual', subtitle: 'Free for 7 days. Cancel anytime.' },
  premiumTheme: { title: 'Make Every Affirmation Beautiful', subtitle: 'Unlock every premium theme and motion background.' },
  category: { title: 'Affirmations for Every Goal', subtitle: 'Wealth, career, love, health, confidence and more.' },
  recordingLimit: { title: 'Record Without Limits', subtitle: 'Free includes 3 recordings. Pro is unlimited.' },
  frequencyLibrary: { title: 'The Full Frequency Library', subtitle: '528Hz, 396Hz, 639Hz, ocean, lo-fi and deep sleep.' },
  sleepTimer: { title: 'Fall Asleep to Your Own Voice', subtitle: 'Loop your affirmations with a sleep timer.' },
  meditation: { title: 'The Complete Meditation Library', subtitle: 'Morning, anxiety, sleep and wealth sessions.' },
  offlineDownload: { title: 'Meditate Anywhere, Offline', subtitle: 'Download sessions for flights and quiet places.' },
  boardLimit: { title: 'Dream Bigger', subtitle: 'Create unlimited vision boards for every area of life.' },
  photoLimit: { title: 'Add Every Dream', subtitle: 'Free boards hold 5 photos. Pro boards are unlimited.' },
  mindMovie: { title: 'Watch Your Dreams Come Alive', subtitle: 'Your photos, your voice and music in a 1-tap Mind Movie.' },
  journalHistory: { title: 'Your Whole Journey, Saved', subtitle: 'See every journal entry, not just the last 7 days.' },
  streakInsights: { title: 'See Your Growth', subtitle: 'Unlock streak insights and ritual trends.' },
  reminderLimit: { title: 'Reminders All Day Long', subtitle: 'Create a custom schedule with unlimited reminders.' },
  profile: { title: 'Go Pro', subtitle: 'Everything in Manifest, unlocked.' },
};
