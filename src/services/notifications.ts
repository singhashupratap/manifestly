import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { TRIAL_LENGTH_DAYS, TRIAL_REMINDER_DAY } from '@/constants/products';
import { AFFIRMATIONS } from '@/data/affirmations';
import { FREE_LIMITS, canUseCategory, hasPro } from '@/features/gating';
import { addDays, fromDayKey, toDayKey } from '@/lib/dates';
import { personalize } from '@/lib/text';
import { useProgressStore } from '@/store/useProgressStore';
import { getTier } from '@/store/useSubscriptionStore';
import { useUserStore, type NotificationPermission } from '@/store/useUserStore';
import type { PlanTier, Reminder } from '@/types';

const REMINDER_CHANNEL = 'daily-affirmations';
const ACCOUNT_CHANNEL = 'account';
type NotificationKind = 'affirmation' | 'trial' | 'nudge';

/** Call once at startup (module scope of the root layout). */
export function configureNotifications() {
  if (Platform.OS === 'web') return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    Notifications.setNotificationChannelAsync(REMINDER_CHANNEL, {
      name: 'Daily affirmations',
      importance: Notifications.AndroidImportance.DEFAULT,
      lightColor: '#7C6CF2',
    }).catch(() => undefined);
    Notifications.setNotificationChannelAsync(ACCOUNT_CHANNEL, {
      name: 'Account & subscription',
      importance: Notifications.AndroidImportance.DEFAULT,
    }).catch(() => undefined);
  }
}

function toPermission(status: Notifications.NotificationPermissionsStatus): NotificationPermission {
  if (status.granted) return 'granted';
  if (Platform.OS === 'ios' && status.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) return 'granted';
  return status.canAskAgain ? 'undetermined' : 'denied';
}

export async function getNotificationPermission(): Promise<NotificationPermission> {
  if (Platform.OS === 'web') return 'denied';
  const p = toPermission(await Notifications.getPermissionsAsync());
  useUserStore.getState().setNotificationPermission(p);
  return p;
}

export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (Platform.OS === 'web') return 'denied';
  const current = await Notifications.getPermissionsAsync();
  const status =
    current.granted || !current.canAskAgain
      ? current
      : await Notifications.requestPermissionsAsync({
          ios: { allowAlert: true, allowSound: true, allowBadge: false },
        });
  const p = toPermission(status);
  useUserStore.getState().setNotificationPermission(p);
  return p;
}

/** The reminders the current plan may deliver: every enabled one for Pro, the earliest one for Free. */
export function deliverableReminders(reminders: Reminder[], tier: PlanTier): Reminder[] {
  const enabled = reminders.filter((r) => r.enabled);
  return hasPro(tier) ? enabled : enabled.slice(0, FREE_LIMITS.maxReminders);
}

function pickAffirmationText(seed: number): string {
  const { preferences, profile } = useUserStore.getState();
  const tier = getTier();
  const allowed = preferences.feedCategories.filter((c) => canUseCategory(tier, c).allowed);
  const pool = AFFIRMATIONS.filter((a) => allowed.includes(a.category));
  const list = pool.length > 0 ? pool : AFFIRMATIONS.filter((a) => a.category === 'everyday');
  return personalize(list[seed % list.length].text, profile.firstName);
}

async function cancelKind(kind: NotificationKind) {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((n) => (n.content.data as { kind?: string } | null)?.kind === kind)
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
}

let syncChain: Promise<void> = Promise.resolve();

/**
 * Re-schedules all daily affirmation reminders from the store. Serialised so overlapping calls
 * (tier change + foreground) never double-schedule. Each sync picks fresh affirmation text,
 * so running it on every app foreground keeps the reminders varied.
 */
export function syncReminders(): Promise<void> {
  syncChain = syncChain.then(doSync).catch((e) => {
    if (__DEV__) console.warn('[notifications] sync failed', e);
  });
  return syncChain;
}

/** Older plain labels ("Morning") read as "Morning affirmation for Asha"; new descriptive ones are used as they are. */
const PLAIN_LABELS = ['morning', 'midday', 'evening', 'night', 'reminder'];
function reminderTitle(label: string, firstName: string) {
  if (PLAIN_LABELS.includes(label.trim().toLowerCase())) {
    return firstName ? `${label} affirmation for ${firstName}` : `Your ${label.toLowerCase()} affirmation`;
  }
  return firstName ? `${label} · ${firstName}` : label;
}

async function doSync() {
  if (Platform.OS === 'web') return;
  const store = useUserStore.getState();
  await cancelKind('affirmation');
  const ids: Record<string, string | null> = Object.fromEntries(store.reminders.map((r) => [r.id, null]));
  const permission = (await Notifications.getPermissionsAsync()).granted;
  if (permission) {
    const firstName = store.profile.firstName.trim();
    const deliverable = deliverableReminders(store.reminders, getTier());
    const daySalt = new Date().getDate() * 7;
    for (const [i, reminder] of deliverable.entries()) {
      ids[reminder.id] = await Notifications.scheduleNotificationAsync({
        content: {
          title: reminderTitle(reminder.label, firstName),
          body: pickAffirmationText(daySalt + i * 13 + reminder.hour),
          data: { kind: 'affirmation', url: '/home' },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: reminder.hour,
          minute: reminder.minute,
          channelId: REMINDER_CHANNEL,
        },
      });
    }
  }
  useUserStore.getState().setReminderNotificationIds(ids);
}

export interface Nudge {
  date: Date;
  title: string;
  body: string;
  url: string;
}

export interface NudgeInput {
  now: Date;
  streak: number;
  lastActiveDay: string | null;
  firstName: string;
  wish: string;
}

const NUDGE_HOUR = 19;
const NUDGE_MINUTE = 30;

/**
 * "Missed activity" nudges, planned from today's state. They are re-planned every time the
 * app opens or a ritual step is done, so a user who keeps showing up never sees the
 * "we missed you" ones: only people who skip a day (or more) get them.
 *
 * - Tonight 8 PM: streak would end at midnight (active yesterday, not yet today).
 * - Tomorrow 7:30 PM: "keep your streak" if active today, otherwise "we missed you".
 * - Day 3 and day 7, 7:30 PM: gentle come-back messages, using their onboarding wish.
 */
export function planNudges({ now, streak, lastActiveDay, firstName, wish }: NudgeInput): Nudge[] {
  const today = toDayKey(now);
  const name = firstName.trim();
  const shortWish = wish.trim().length > 60 ? `${wish.trim().slice(0, 57)}…` : wish.trim();
  const at = (offset: number, hour: number, minute: number) => {
    const d = fromDayKey(addDays(today, offset));
    d.setHours(hour, minute, 0, 0);
    return d;
  };
  const activeToday = lastActiveDay === today;
  const nudges: Nudge[] = [];

  const tonight = at(0, 20, 0);
  if (!activeToday && streak >= 1 && lastActiveDay === addDays(today, -1) && tonight.getTime() > now.getTime() + 10 * 60_000) {
    nudges.push({
      date: tonight,
      title: `🔥 Don't lose your ${streak}-day streak`,
      body: `${name ? `${name}, ` : ''}2 minutes of affirmations tonight keeps it going.`,
      url: '/home',
    });
  }

  nudges.push(
    activeToday && streak >= 1
      ? {
          date: at(1, NUDGE_HOUR, NUDGE_MINUTE),
          title: `🔥 Day ${streak + 1} is waiting`,
          body: `Keep your ${streak}-day streak alive. Your ritual takes just 2 minutes.`,
          url: '/home',
        }
      : {
          date: at(1, NUDGE_HOUR, NUDGE_MINUTE),
          title: `We missed you${name ? `, ${name}` : ''} 🌙`,
          body: shortWish
            ? `“${shortWish}” — read it once today and feel it as already yours.`
            : 'Your 2-minute ritual is ready. Small steps call big things in.',
          url: '/home',
        },
    {
      date: at(3, NUDGE_HOUR, NUDGE_MINUTE),
      title: 'Your dreams are waiting ✨',
      body: 'Open your vision board and look at your dreams for 60 seconds today.',
      url: '/vision',
    },
    {
      date: at(7, NUDGE_HOUR, NUDGE_MINUTE),
      title: `Start fresh today${name ? `, ${name}` : ''} 🌠`,
      body: shortWish ? `Your wish “${shortWish}” is still waiting for you.` : 'One affirmation today is all it takes to begin again.',
      url: '/home',
    },
  );
  return nudges;
}

let nudgeChain: Promise<void> = Promise.resolve();

/** Re-plans the missed-activity nudges (see `planNudges`). Safe to call often. */
export function syncNudges(): Promise<void> {
  nudgeChain = nudgeChain.then(doSyncNudges).catch((e) => {
    if (__DEV__) console.warn('[notifications] nudge sync failed', e);
  });
  return nudgeChain;
}

async function doSyncNudges() {
  if (Platform.OS === 'web') return;
  await cancelKind('nudge');
  const { preferences, profile, onboarding } = useUserStore.getState();
  if (preferences.missedDayNudges === false || !onboarding.completed) return;
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  const { streak } = useProgressStore.getState();
  const nudges = planNudges({
    now: new Date(),
    streak: streak.current,
    lastActiveDay: streak.lastActiveDay,
    firstName: profile.firstName,
    wish: profile.wish ?? '',
  });
  for (const n of nudges) {
    await Notifications.scheduleNotificationAsync({
      content: { title: n.title, body: n.body, data: { kind: 'nudge', url: n.url } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: n.date, channelId: REMINDER_CHANNEL },
    });
  }
}

/**
 * Local "your trial ends in 2 days" reminder on Day 5 (the promise made on the trial paywall).
 * Pass the trial's end date; does nothing when the reminder time has already passed.
 */
export async function scheduleTrialReminder(trialEndsAtIso: string | null) {
  if (Platform.OS === 'web') return;
  await cancelKind('trial');
  if (!trialEndsAtIso) return;
  const end = new Date(trialEndsAtIso).getTime();
  const fireAt = end - (TRIAL_LENGTH_DAYS - TRIAL_REMINDER_DAY) * 86_400_000;
  if (!Number.isFinite(fireAt) || fireAt <= Date.now() + 60_000) return;
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Your free trial ends in 2 days',
      body: 'Keep your full ritual, or cancel anytime in your store subscription settings.',
      data: { kind: 'trial', url: '/profile' },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(fireAt), channelId: ACCOUNT_CHANNEL },
  });
}

export async function cancelTrialReminder() {
  if (Platform.OS === 'web') return;
  await cancelKind('trial');
}

/** Cancels every scheduled notification (used on Delete Account / data reset). */
export async function cancelAllNotifications() {
  if (Platform.OS === 'web') return;
  await Notifications.cancelAllScheduledNotificationsAsync();
}
