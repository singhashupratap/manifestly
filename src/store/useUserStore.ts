import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_THEME_ID, getTheme } from '@/constants/backgrounds';
import type { AffirmationFont } from '@/constants/theme';
import { categoriesForGoals } from '@/data/affirmations';
import { canAddReminder, canUseCategory, canUseTheme, hasPro } from '@/features/gating';
import { createId } from '@/lib/id';
import { zustandStorage } from '@/lib/storage';
import type {
  AffirmationCategoryId,
  AuthStatus,
  AuthUser,
  GateResult,
  GoalId,
  PlanTier,
  Reminder,
  ReminderSlot,
} from '@/types';
import { getOwnedPacks, getTier } from './useSubscriptionStore';
import { defaultAffirmationLanguage, type AffirmationLanguage, type GrammarForm } from '@/data/i18n';
import { deviceLocale } from '@/lib/region';

export type Appearance = 'system' | 'light' | 'dark';
export type AudioQuality = 'standard' | 'high';
export type NotificationPermission = 'undetermined' | 'granted' | 'denied';

/** Onboarding choices. 11:11 AM and 11:11 PM are on by default. */
export const REMINDER_PRESETS: Record<Exclude<ReminderSlot, 'custom'>, { label: string; hour: number; minute: number }> = {
  morning: { label: '11:11 Make a wish ✨', hour: 11, minute: 11 },
  midday: { label: '3:33 Gratitude pause 🙏', hour: 15, minute: 33 },
  night: { label: '11:11 Night intention 🌙', hour: 23, minute: 11 },
};

/** The default times before 11:11, as first saved by onboarding. */
const OLD_DEFAULTS: { slot: Reminder['slot']; label: string; hour: number; minute: number }[] = [
  { slot: 'morning', label: 'Morning', hour: 8, minute: 0 },
  { slot: 'night', label: 'Night', hour: 21, minute: 30 },
];

/**
 * Moves reminders still exactly at the old defaults to the new 11:11 ones. Anything the user
 * changed (time or name), and the Midday reminder, is left as it is.
 */
export function upgradeOldDefaultReminders(reminders: Reminder[]): Reminder[] {
  const upgraded = reminders.map((r) => {
    const old = OLD_DEFAULTS.find((d) => d.slot === r.slot && d.label === r.label && d.hour === r.hour && d.minute === r.minute);
    if (!old || r.slot === 'custom') return r;
    const next = REMINDER_PRESETS[r.slot];
    return { ...r, label: next.label, hour: next.hour, minute: next.minute, notificationId: null };
  });
  return upgraded.sort((a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute));
}

/** Ready-made reminder names to tap instead of typing. */
export const REMINDER_LABEL_IDEAS = [
  'Make a wish ✨',
  'Rise & shine affirmation ☀️',
  'Gratitude pause 🙏',
  'Money mindset check-in 💰',
  'Breathe & believe 🌿',
  'Visualize your dream 🎯',
  'Self-love moment 💖',
  'Chant time 📿',
  'Night intention 🌙',
  'Script tomorrow ✍️',
];

interface Preferences {
  themeId: string;
  affirmationFont: AffirmationFont;
  appearance: Appearance;
  /** Show the background theme behind every screen (not just the affirmation card). */
  themeEverywhere: boolean;
  hapticsEnabled: boolean;
  audioQuality: AudioQuality;
  /** Categories mixed into the Home affirmation feed. */
  feedCategories: AffirmationCategoryId[];
  /** Language the Home affirmations are shown in. */
  affirmationLanguage: AffirmationLanguage;
  /** Masculine / feminine wording for gendered languages. */
  grammarForm: GrammarForm;
  /** "We missed you" / streak-at-risk nudges. Missing in old saves = on. */
  missedDayNudges?: boolean;
}

interface UserState {
  /** `photoUri`: profile photo path relative to the document directory (`avatar/<id>.jpg`). */
  /**
   * `wish`: the one wish written during onboarding (also saved as a custom affirmation,
   * whose id is `wishAffirmationId`, so editing the wish updates that affirmation).
   */
  profile: {
    firstName: string;
    goals: GoalId[];
    /** Free-text goal from "Something else" in onboarding. */
    otherGoal?: string;
    photoUri?: string | null;
    wish?: string;
    wishAffirmationId?: string | null;
  };
  auth: { status: AuthStatus; user: AuthUser | null };
  /** `lastUpsellAt`: epoch ms of the last proactive (milestone) paywall, to keep upsells rare. */
  onboarding: { completed: boolean; trialOfferSeen: boolean; lastUpsellAt?: number };
  preferences: Preferences;
  reminders: Reminder[];
  notificationPermission: NotificationPermission;

  setFirstName(name: string): void;
  setProfilePhoto(uri: string | null): void;
  setGoals(goals: GoalId[], otherGoal?: string): void;
  setWish(wish: string, affirmationId: string | null): void;
  setMissedDayNudges(on: boolean): void;
  completeOnboarding(): void;
  markTrialOfferSeen(): void;
  markUpsellShown(): void;
  setAuthenticated(user: AuthUser): void;
  continueAsGuest(): void;
  signOutLocal(): void;

  setTheme(themeId: string): GateResult;
  setAffirmationFont(font: AffirmationFont): void;
  setAffirmationLanguage(language: AffirmationLanguage): void;
  setGrammarForm(form: GrammarForm): void;
  setAppearance(appearance: Appearance): void;
  setThemeEverywhere(enabled: boolean): void;
  setHapticsEnabled(enabled: boolean): void;
  setAudioQuality(quality: AudioQuality): void;
  setFeedCategories(categories: AffirmationCategoryId[]): GateResult;

  /** Replaces reminders with presets chosen in onboarding. */
  setReminderSlots(slots: Exclude<ReminderSlot, 'custom'>[]): void;
  addReminder(input: { hour: number; minute: number; label?: string }): GateResult & { reminder?: Reminder };
  updateReminder(id: string, patch: Partial<Omit<Reminder, 'id'>>): GateResult;
  removeReminder(id: string): Reminder | null;
  setNotificationPermission(p: NotificationPermission): void;

  /** Records which notification each reminder is scheduled under (null = not scheduled). */
  setReminderNotificationIds(ids: Record<string, string | null>): void;

  /**
   * Brings stored preferences back within the plan's limits after a downgrade (e.g. trial ended).
   * Reminders are not touched: the scheduler only schedules as many as the plan allows, so the
   * user's full schedule returns automatically if they upgrade again.
   */
  enforcePlanLimits(tier: PlanTier): void;
}

const initialState = {
  profile: { firstName: '', goals: [] as GoalId[] },
  auth: { status: 'signedOut' as AuthStatus, user: null as AuthUser | null },
  onboarding: { completed: false, trialOfferSeen: false },
  preferences: {
    themeId: DEFAULT_THEME_ID,
    affirmationFont: 'serif' as AffirmationFont,
    appearance: 'system' as Appearance,
    themeEverywhere: true,
    hapticsEnabled: true,
    audioQuality: 'high' as AudioQuality,
    feedCategories: ['everyday'] as AffirmationCategoryId[],
    affirmationLanguage: defaultAffirmationLanguage(deviceLocale()),
    grammarForm: 'm' as GrammarForm,
    missedDayNudges: true,
  },
  reminders: [] as Reminder[],
  notificationPermission: 'undetermined' as NotificationPermission,
};

export const useUserStore = create<UserState>()(
  persist(
    (set, get) => ({
      ...initialState,

      setFirstName: (name) => set((s) => ({ profile: { ...s.profile, firstName: name.trim().slice(0, 40) } })),
      setProfilePhoto: (photoUri) => set((s) => ({ profile: { ...s.profile, photoUri } })),

      setGoals: (goals, otherGoal) =>
        set((s) => ({
          profile: { ...s.profile, goals, ...(otherGoal !== undefined ? { otherGoal: otherGoal.trim().slice(0, 60) } : null) },
          preferences: { ...s.preferences, feedCategories: categoriesForGoals(goals) },
        })),

      setWish: (wish, wishAffirmationId) =>
        set((s) => ({ profile: { ...s.profile, wish: wish.trim().slice(0, 90), wishAffirmationId } })),

      completeOnboarding: () => set((s) => ({ onboarding: { ...s.onboarding, completed: true } })),
      markTrialOfferSeen: () => set((s) => ({ onboarding: { ...s.onboarding, trialOfferSeen: true } })),
      markUpsellShown: () => set((s) => ({ onboarding: { ...s.onboarding, lastUpsellAt: Date.now() } })),

      setAuthenticated: (user) =>
        set((s) => ({
          auth: { status: 'authenticated', user },
          profile: {
            ...s.profile,
            firstName: s.profile.firstName || (user.displayName?.split(' ')[0] ?? ''),
          },
        })),

      continueAsGuest: () => set({ auth: { status: 'guest', user: null } }),
      signOutLocal: () => set({ auth: { status: 'signedOut', user: null } }),

      setTheme: (themeId) => {
        const gate = canUseTheme(getTier(), getTheme(themeId), getOwnedPacks());
        if (gate.allowed) set((s) => ({ preferences: { ...s.preferences, themeId } }));
        return gate;
      },

      setAffirmationFont: (affirmationFont) => set((s) => ({ preferences: { ...s.preferences, affirmationFont } })),
      setAffirmationLanguage: (affirmationLanguage) => set((s) => ({ preferences: { ...s.preferences, affirmationLanguage } })),
      setGrammarForm: (grammarForm) => set((s) => ({ preferences: { ...s.preferences, grammarForm } })),
      setMissedDayNudges: (missedDayNudges) => set((s) => ({ preferences: { ...s.preferences, missedDayNudges } })),
      setAppearance: (appearance) => set((s) => ({ preferences: { ...s.preferences, appearance } })),
      setThemeEverywhere: (themeEverywhere) => set((s) => ({ preferences: { ...s.preferences, themeEverywhere } })),
      setHapticsEnabled: (hapticsEnabled) => set((s) => ({ preferences: { ...s.preferences, hapticsEnabled } })),
      setAudioQuality: (audioQuality) => set((s) => ({ preferences: { ...s.preferences, audioQuality } })),

      setFeedCategories: (categories) => {
        const tier = getTier();
        for (const c of categories) {
          const gate = canUseCategory(tier, c);
          if (!gate.allowed) return gate;
        }
        const next = categories.length > 0 ? categories : (['everyday'] as AffirmationCategoryId[]);
        set((s) => ({ preferences: { ...s.preferences, feedCategories: next } }));
        return { allowed: true };
      },

      setReminderSlots: (slots) => {
        const reminders: Reminder[] = slots.map((slot) => ({
          id: createId(),
          slot,
          label: REMINDER_PRESETS[slot].label,
          hour: REMINDER_PRESETS[slot].hour,
          minute: REMINDER_PRESETS[slot].minute,
          enabled: true,
          notificationId: null,
        }));
        set({ reminders });
      },

      addReminder: ({ hour, minute, label }) => {
        const active = get().reminders.filter((r) => r.enabled).length;
        const gate = canAddReminder(getTier(), active);
        if (!gate.allowed) return gate;
        const reminder: Reminder = {
          id: createId(),
          slot: 'custom',
          label: label?.trim() || 'Reminder',
          hour,
          minute,
          enabled: true,
          notificationId: null,
        };
        set((s) => ({ reminders: [...s.reminders, reminder].sort((a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute)) }));
        return { allowed: true, reminder };
      },

      updateReminder: (id, patch) => {
        const current = get().reminders.find((r) => r.id === id);
        if (!current) return { allowed: true };
        if (patch.enabled === true && !current.enabled) {
          const active = get().reminders.filter((r) => r.enabled).length;
          const gate = canAddReminder(getTier(), active);
          if (!gate.allowed) return gate;
        }
        set((s) => ({
          reminders: s.reminders
            .map((r) => (r.id === id ? { ...r, ...patch } : r))
            .sort((a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute)),
        }));
        return { allowed: true };
      },

      removeReminder: (id) => {
        const removed = get().reminders.find((r) => r.id === id) ?? null;
        set((s) => ({ reminders: s.reminders.filter((r) => r.id !== id) }));
        return removed;
      },

      setNotificationPermission: (notificationPermission) => set({ notificationPermission }),

      setReminderNotificationIds: (ids) =>
        set((s) => ({
          reminders: s.reminders.map((r) => (r.id in ids ? { ...r, notificationId: ids[r.id] ?? null } : r)),
        })),

      enforcePlanLimits: (tier) => {
        if (hasPro(tier)) return;
        const { preferences } = get();
        const feed = preferences.feedCategories.filter((c) => canUseCategory(tier, c).allowed);
        set({ preferences: { ...preferences, feedCategories: feed.length > 0 ? feed : ['everyday'] } });
      },
    }),
    {
      name: 'user.v1',
      version: 2,
      storage: zustandStorage,
      // v2: untouched old default reminders (8:00 AM, 9:30 PM) become 11:11 AM / 11:11 PM.
      migrate: (persisted, version) => {
        const p = (persisted ?? {}) as Partial<UserState>;
        if (version < 2 && Array.isArray(p.reminders)) p.reminders = upgradeOldDefaultReminders(p.reminders);
        return p as UserState;
      },
      // Keep defaults for preferences added after the user's data was saved.
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<UserState>;
        return { ...current, ...p, preferences: { ...current.preferences, ...p.preferences } };
      },
      partialize: (s) => ({
        profile: s.profile,
        auth: s.auth,
        onboarding: s.onboarding,
        preferences: s.preferences,
        reminders: s.reminders,
        notificationPermission: s.notificationPermission,
      }),
    },
  ),
);

export const resetUserStore = () => useUserStore.setState({ ...initialState });
