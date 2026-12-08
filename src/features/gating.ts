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
 * | Daily affirmations     | 10 per day               | Unlimited                           |
 * | Affirmation categories | 1 (`everyday`)           | All                                 |
 * | Custom affirmations    | 1                        | Unlimited                           |
 * | Chant counter          | Preset targets           | + custom targets                    |
 * | Daily reminders        | 1 per day                | Unlimited custom schedule           |
 * | Backgrounds            | 5 free (+ bought packs)  | All premium + your own photos       |
 * | Own-voice recordings   | Max 3, 2 free beds       | Unlimited + sound library + timer   |
 * | Sound library          | 2 beds, 20s previews     | All 16 music & nature tracks        |
 * | Guided meditations     | 3 starters + 60s previews| Full library, music picker, offline |
 * | Vision board           | 1 board, max 2 photos    | Unlimited boards + Mind Movie       |
 * | Journal                | Last 7 days history      | Unlimited history + streak insights |
 */
export const FREE_LIMITS = {
  freeCategoryIds: ['everyday'] as readonly AffirmationCategoryId[],
  dailyAffirmations: 10,
  maxCustomAffirmations: 1,
  maxReminders: 1,
  maxRecordings: 3,
  maxBoards: 1,
  maxPhotosPerBoard: 2,
  journalHistoryDays: 7,
  /** Longest chant round on Free (a full 108 mala is Pro). */
  maxChantCount: 10,
  /** Free can repeat a recording up to 10 times in a row; more is Pro. */
  maxRecordingRepeat: 10,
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

/** Free users hear the opening of Pro sessions; returns the preview length in seconds, or null for full access. */
export function meditationPreviewSeconds(tier: PlanTier, meditation: Meditation, previewSec: number): number | null {
  return canPlayMeditation(tier, meditation).allowed ? null : previewSec;
}

export function canAddCustomAffirmation(tier: PlanTier, currentCount: number): GateResult {
  if (hasPro(tier) || currentCount < FREE_LIMITS.maxCustomAffirmations) return ALLOWED;
  return { allowed: false, reason: 'customAffirmationLimit' };
}

/** How many of the user's own affirmations the plan shows (oldest first); Infinity for Pro. */
export function visibleCustomAffirmations(tier: PlanTier): number {
  return hasPro(tier) ? Number.POSITIVE_INFINITY : FREE_LIMITS.maxCustomAffirmations;
}

export function canUseChantTarget(tier: PlanTier, target: number): GateResult {
  if (hasPro(tier) || target <= FREE_LIMITS.maxChantCount) return ALLOWED;
  return { allowed: false, reason: 'chantLimit' };
}

/** `times`: plays of one recording in a row (0 = endless, a Pro loop). */
export function canRepeatRecording(tier: PlanTier, times: number): GateResult {
  if (hasPro(tier) || (times >= 1 && times <= FREE_LIMITS.maxRecordingRepeat)) return ALLOWED;
  return { allowed: false, reason: 'voiceRepeat' };
}

export function canLoopMeditation(tier: PlanTier): GateResult {
  return hasPro(tier) ? ALLOWED : { allowed: false, reason: 'meditationLoop' };
}

export function canUseCustomChantTarget(tier: PlanTier): GateResult {
  return hasPro(tier) ? ALLOWED : { allowed: false, reason: 'chantCustomTarget' };
}

/** Changing a meditation's music is a Pro perk. */
export function canChangeMeditationMusic(tier: PlanTier): GateResult {
  return hasPro(tier) ? ALLOWED : { allowed: false, reason: 'frequencyLibrary' };
}

/** Minimum gap between proactive milestone upsells for free users. */
export const MILESTONE_UPSELL_GAP_MS = 3 * 24 * 60 * 60 * 1000;

/** Whether to celebrate a completed ritual with a (rare) Pro offer. */
export function shouldShowMilestoneUpsell(tier: PlanTier, lastUpsellAt: number | undefined, now: number = Date.now()): boolean {
  return !hasPro(tier) && now - (lastUpsellAt ?? 0) >= MILESTONE_UPSELL_GAP_MS;
}

/** Free users see a limited number of affirmations per day; returns null when unlimited. */
export function dailyAffirmationLimit(tier: PlanTier): number | null {
  return hasPro(tier) ? null : FREE_LIMITS.dailyAffirmations;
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

/** Categories only Pro members can use on the vision board. */
export const PRO_VISION_CATEGORIES: readonly import('@/types').VisionCategory[] = ['wishes'];

export function isProVisionCategory(category: import('@/types').VisionCategory): boolean {
  return PRO_VISION_CATEGORIES.includes(category);
}

export function canUseVisionCategory(tier: PlanTier, category: import('@/types').VisionCategory): GateResult {
  if (hasPro(tier) || !isProVisionCategory(category)) return ALLOWED;
  return { allowed: false, reason: 'wishes' };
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

/** The few rows that matter most at sign-up, in the order people care about them. */
export const TRIAL_COMPARISON_LABELS = [
  'Wishes 🌠 vision category',
  '1-Tap Mind Movie',
  'Affirmations per day',
  'Own-voice recordings',
  'Music & sound library',
  'Guided meditations',
  'Vision boards',
] as const;

/** Human-readable rows for the Free vs Pro comparison table on the paywall. */
export const COMPARISON_ROWS: { label: string; free: string; pro: string }[] = [
  { label: 'Affirmations per day', free: '10', pro: 'Unlimited' },
  { label: 'Affirmation categories', free: '1 basic', pro: 'All 8' },
  { label: 'Your own affirmations', free: '1', pro: 'Unlimited' },
  { label: 'Chant counter', free: 'Up to 10 per round', pro: '21 · 51 · 108 · any number' },
  { label: 'Daily reminders', free: '1 per day', pro: 'Unlimited' },
  { label: 'Background themes', free: '5 free', pro: 'All premium' },
  { label: 'Your own photos as backgrounds', free: '—', pro: '✓' },
  { label: 'Own-voice recordings', free: 'Up to 3', pro: 'Unlimited' },
  { label: 'Repeat a recording', free: 'Up to 10×', pro: '11× · 21× · 108× · any number' },
  { label: 'Music & sound library', free: '2 sounds', pro: 'All 16' },
  { label: 'Sleep timer', free: '—', pro: '✓' },
  { label: 'Guided meditations', free: '3 + 60s previews', pro: 'All 12 · pick music' },
  { label: 'Offline downloads', free: '—', pro: '✓' },
  { label: 'Loop a meditation', free: '—', pro: '✓' },
  { label: 'Vision boards', free: '1 board · 2 photos', pro: 'Unlimited' },
  { label: 'Wishes 🌠 vision category', free: '—', pro: '✓' },
  { label: '1-Tap Mind Movie', free: '—', pro: '✓' },
  { label: 'Journal history', free: 'Last 7 days', pro: 'Unlimited + insights' },
];

export const TRIAL_COMPARISON_ROWS = TRIAL_COMPARISON_LABELS.map((label) => {
  const row = COMPARISON_ROWS.find((r) => r.label === label);
  if (!row) throw new Error(`Missing comparison row: ${label}`);
  return row;
});

/** Paywall headline per trigger, so the upsell speaks to what the user just tried. */
export const PAYWALL_COPY: Record<import('@/types').PaywallReason, { title: string; subtitle: string }> = {
  onboarding: { title: 'Unlock Your Full Manifestation Ritual', subtitle: 'Free for 7 days. Cancel anytime.' },
  photoTheme: { title: 'Affirm on Your Own Photos', subtitle: 'Set any photo as your affirmation background — your family, your dream home, your favourite place.' },
  premiumTheme: { title: 'Make Every Affirmation Beautiful', subtitle: 'Unlock every premium theme and motion background.' },
  category: { title: 'Affirmations for Every Goal', subtitle: 'Wealth, career, love, health, confidence and more.' },
  recordingLimit: { title: 'Record Without Limits', subtitle: 'Free includes 3 recordings. Pro is unlimited.' },
  frequencyLibrary: { title: 'Unlock the Full Sound Library', subtitle: 'Piano, singing bowls, celestial pads, forest dawn, 528Hz and 11 more.' },
  sleepTimer: { title: 'Fall Asleep to Your Own Voice', subtitle: 'Loop your affirmations with a sleep timer.' },
  meditation: { title: 'The Complete Meditation Library', subtitle: 'Morning, anxiety, sleep and wealth sessions.' },
  offlineDownload: { title: 'Meditate Anywhere, Offline', subtitle: 'Download sessions for flights and quiet places.' },
  boardLimit: { title: 'Dream Bigger', subtitle: 'Create unlimited vision boards for every area of life.' },
  photoLimit: { title: 'Add Every Dream', subtitle: 'Free boards hold 2 photos. Pro boards are unlimited.' },
  wishes: { title: 'Manifest Anything You Wish', subtitle: 'Your dream car, your own land, that special someone — Wishes is a Pro category for every dream.' },
  mindMovie: { title: 'Watch Your Dreams Come Alive', subtitle: 'Your photos, your voice and music in a 1-tap Mind Movie.' },
  journalHistory: { title: 'Your Whole Journey, Saved', subtitle: 'See every journal entry, not just the last 7 days.' },
  streakInsights: { title: 'See Your Growth', subtitle: 'Unlock streak insights and ritual trends.' },
  reminderLimit: { title: 'Reminders All Day Long', subtitle: 'Create a custom schedule with unlimited reminders.' },
  profile: { title: 'Go Pro', subtitle: 'Everything in Manifestly, unlocked.' },
  meditationPreview: { title: 'Keep Going — Finish This Session', subtitle: 'That was the first minute. Unlock every meditation and the music behind it.' },
  dailyLimit: { title: "You've Read Today's 10 Free Affirmations", subtitle: 'Keep the momentum going with unlimited affirmations in every category.' },
  customAffirmationLimit: { title: 'Write Every Affirmation You Need', subtitle: 'Free includes 1 personal affirmation. Pro lets you add unlimited.' },
  meditationLoop: { title: 'Loop Your Favourite Session', subtitle: 'Play a meditation again and again, perfect for falling asleep. Loop is part of Pro.' },
  chantLimit: { title: 'Complete Your Full Mala', subtitle: 'Free rounds stop at 10. Chant 21, 51, 108 or any number with Pro.' },
  voiceRepeat: { title: 'Hear It Again and Again', subtitle: 'Free repeats up to 10 times. Repeat your own voice 11, 21, 108 or any number of times with Pro.' },
  chantCustomTarget: { title: 'Set Any Chant Target', subtitle: 'Choose your own number — 11, 1,008 or anything in between.' },
  milestone: { title: 'You Completed Your Ritual!', subtitle: 'Lock in the habit with every meditation, sound and affirmation category.' },
};
