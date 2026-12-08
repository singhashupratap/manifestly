/**
 * Shared domain types. Kept framework-free so stores, services and screens agree on one shape.
 */

/** Effective plan. `trial` grants the same entitlements as `pro`. */
export type PlanTier = 'free' | 'trial' | 'pro';

export type BillingPlan = 'monthly' | 'yearly';

export type GoalId = 'wealth' | 'career' | 'health' | 'love' | 'confidence';

/** `everyday` is the single free affirmation category; the rest require Pro. */
export type AffirmationCategoryId = 'everyday' | GoalId | 'gratitude' | 'sleep';

export interface AffirmationCategory {
  id: AffirmationCategoryId;
  title: string;
  description: string;
  emoji: string;
  isFree: boolean;
}

export interface Affirmation {
  id: string;
  /** May contain `{name}`, replaced with the user's first name at render time. */
  text: string;
  category: AffirmationCategoryId;
  /** Written by the user. */
  custom?: boolean;
  /** Machine translations of a custom affirmation, by language code. */
  translations?: Partial<Record<string, string>>;
}

export type ReminderSlot = 'morning' | 'midday' | 'night' | 'custom';

export interface Reminder {
  id: string;
  slot: ReminderSlot;
  label: string;
  hour: number;
  minute: number;
  enabled: boolean;
  /** Identifier returned by expo-notifications so the reminder can be cancelled. */
  notificationId: string | null;
}

export type AuthProvider = 'apple' | 'google' | 'email' | 'guest';

export type AuthStatus = 'signedOut' | 'guest' | 'authenticated';

export interface AuthUser {
  id: string;
  email: string | null;
  provider: AuthProvider;
  displayName: string | null;
}

export type ThemeMotion = 'none' | 'shimmer' | 'aurora' | 'waves' | 'drift' | 'twinkle';

export interface BackgroundTheme {
  id: string;
  name: string;
  tier: 'free' | 'premium';
  /** Set for premium themes: the one-time pack that unlocks it. */
  packId: ThemePackId | null;
  /** At least two gradient stops (expo-linear-gradient requirement). */
  colors: readonly [string, string, ...string[]];
  locations?: readonly [number, number, ...number[]];
  start: { x: number; y: number };
  end: { x: number; y: number };
  textColor: string;
  /** Secondary text, icons and glass borders on top of the theme. */
  mutedTextColor: string;
  accent: string;
  motion: ThemeMotion;
  /** Use dark status-bar content when the theme is light. */
  isLight: boolean;
  /** A photo drawn under the gradient (the user's own photo backgrounds, Pro). Stored relative path. */
  image?: string;
}

export type ThemePackId = 'pack_cosmic' | 'pack_golden' | 'pack_ocean' | 'pack_forest' | 'pack_luxe';

export interface ThemePack {
  id: ThemePackId;
  /** Store product identifier (App Store / Play non-consumable) configured in RevenueCat. */
  productId: string;
  name: string;
  description: string;
  themeIds: string[];
  fallbackPrice: string;
}

export type SoundscapeKind = 'frequency' | 'nature' | 'ambient' | 'music';

export interface Soundscape {
  id: string;
  title: string;
  subtitle: string;
  kind: SoundscapeKind;
  /** `require()` module id of a bundled audio file. */
  source: number;
  isFree: boolean;
}

export type MeditationCategoryId = 'morning' | 'anxiety' | 'sleep' | 'wealth';

export interface MeditationCategory {
  id: MeditationCategoryId;
  title: string;
  subtitle: string;
  gradient: readonly [string, string, ...string[]];
}

export interface MeditationCue {
  /** Seconds from the start of the session at which this cue appears. */
  at: number;
  text: string;
}

export interface Meditation {
  id: string;
  title: string;
  description: string;
  category: MeditationCategoryId;
  durationSec: number;
  /** Bundled ambient bed (looped) used when no voice track is configured. */
  bedSoundscapeId: string;
  /** On-screen guidance timeline; doubles as the transcript of the voice track. */
  cues: MeditationCue[];
  isFree: boolean;
}

export interface VoiceRecording {
  id: string;
  title: string;
  /**
   * Path relative to the app's document directory (e.g. `recordings/<id>.m4a`).
   * Resolve with `mediaUri()`: iOS changes the absolute container path on app updates.
   */
  uri: string;
  durationMs: number;
  createdAt: string;
  /** Plays in a row when tapped: 1 (default), 3, 11… or 0 for an endless loop. Repeats are Pro. */
  repeat?: number;
  /** Optional affirmation text the user read while recording. */
  script: string | null;
  /** Trimmed start / end of the take in ms (playback skips the rest). */
  trimStartMs?: number;
  trimEndMs?: number;
  /** Mood tag chosen when saving. */
  mood?: RecordingMood;
  /** About 48 mic levels (0–1) captured while recording, for the waveform. */
  waveform?: number[];
}

export type RecordingMood = 'morning' | 'sleep' | 'wealth' | 'love' | 'health' | 'calm';

export type VisionCategory = 'career' | 'travel' | 'home' | 'health' | 'love' | 'wealth' | 'wishes';

export interface VisionItem {
  id: string;
  /** Path relative to the document directory (e.g. `vision/<id>.jpg`); resolve with `mediaUri()`. */
  uri: string;
  width: number;
  height: number;
  category: VisionCategory;
  /** The user's own words, written on the photo. */
  caption: string;
  /** How the words look on the photo. Missing on photos added before text styles existed. */
  textStyle?: VisionTextStyle;
  createdAt: string;
}

export type VisionTextFont = 'serif' | 'italic' | 'sans';
export type VisionTextColor = 'white' | 'gold' | 'blush' | 'label';
export type VisionTextPosition = 'top' | 'center' | 'bottom';
export interface VisionTextStyle {
  font: VisionTextFont;
  color: VisionTextColor;
  position: VisionTextPosition;
}

export interface VisionBoard {
  id: string;
  title: string;
  createdAt: string;
  items: VisionItem[];
}

export interface JournalEntry {
  /** Local calendar day, `YYYY-MM-DD`. */
  date: string;
  gratitude: string;
  manifesting: string;
  reflection: string;
  updatedAt: string;
}

export type RitualStep = 'affirmation' | 'audio' | 'gratitude';

export interface RitualProgress {
  date: string;
  affirmation: boolean;
  audio: boolean;
  gratitude: boolean;
}

/** Why the paywall was opened; tailors its headline and analytics. */
export type PaywallReason =
  | 'onboarding'
  | 'premiumTheme'
  | 'photoTheme'
  | 'category'
  | 'recordingLimit'
  | 'frequencyLibrary'
  | 'sleepTimer'
  | 'meditation'
  | 'offlineDownload'
  | 'boardLimit'
  | 'photoLimit'
  | 'wishes'
  | 'chantLimit'
  | 'meditationLoop'
  | 'voiceRepeat'
  | 'mindMovie'
  | 'journalHistory'
  | 'streakInsights'
  | 'reminderLimit'
  | 'profile'
  | 'meditationPreview'
  | 'dailyLimit'
  | 'milestone'
  | 'customAffirmationLimit'
  | 'chantCustomTarget';

export type GateResult = { allowed: true } | { allowed: false; reason: PaywallReason };
