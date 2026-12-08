import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { track } from '@/services/analytics';
import { autoBackup, touchProfile } from '@/services/cloudBackup';
import { detectCountryFromIp } from '@/lib/region';
import { noteAppOpened } from '@/services/review';
import { auth } from '@/services/auth';
import { getNotificationPermission, cancelTrialReminder, syncNudges, syncReminders } from '@/services/notifications';
import { purchases } from '@/services/purchases';
import { selectTier, useSubscriptionStore } from '@/store/useSubscriptionStore';
import { useProgressStore } from '@/store/useProgressStore';
import { useUserStore } from '@/store/useUserStore';

/** Routes a notification may open. Anything else falls back to Home. */
const NOTIFICATION_ROUTES = new Set(['/home', '/profile', '/audio', '/vision']);

function openFromNotification(response: Notifications.NotificationResponse | null) {
  if (!response) return;
  const url = (response.notification.request.content.data as { url?: unknown } | null)?.url;
  const target = typeof url === 'string' && NOTIFICATION_ROUTES.has(url) ? url : '/home';
  if (useUserStore.getState().onboarding.completed) router.push(target as Href);
}

/**
 * One-time app startup once fonts and persisted stores are ready:
 * purchases, session restore, plan-change side effects, reminder refresh and notification taps.
 */
export function useAppBootstrap(ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    const cleanups: (() => void)[] = [];
    noteAppOpened();
    track('app_open');

    const userId = useUserStore.getState().auth.user?.id ?? null;
    useSubscriptionStore
      .getState()
      .initialize(userId && !userId.startsWith('demo-') ? userId : null)
      .catch(() => undefined);

    // Country from the internet connection, so fallback / demo prices match where the user is.
    // (Live store prices always come from the user's App Store / Play country.)
    detectCountryFromIp()
      .then((changed) => {
        if (changed) useSubscriptionStore.getState().loadCatalog().catch(() => undefined);
      })
      .catch(() => undefined);

    // Restore / validate the backend session.
    if (auth.mode === 'supabase') {
      auth
        .getCurrentUser()
        .then((user) => {
          const store = useUserStore.getState();
          if (user) {
            store.setAuthenticated(user);
            void touchProfile();
            autoBackup();
          } else if (store.auth.status === 'authenticated') store.signOutLocal(); // Session expired or revoked.
        })
        .catch(() => undefined);
    }
    cleanups.push(
      auth.onSignedOut(() => {
        if (useUserStore.getState().auth.status === 'authenticated') useUserStore.getState().signOutLocal();
      }),
    );

    // React to plan changes: trial ended, upgrade, restore, or the developer switch.
    cleanups.push(
      useSubscriptionStore.subscribe((state, prev) => {
        const tier = selectTier(state);
        if (tier === selectTier(prev)) return;
        if (tier === 'free') useUserStore.getState().enforcePlanLimits(tier);
        if (tier !== 'trial') cancelTrialReminder().catch(() => undefined);
        syncReminders();
      }),
    );

    // Refresh reminder content and entitlement whenever the app returns to the foreground.
    getNotificationPermission()
      .then(() => Promise.all([syncReminders(), syncNudges()]))
      .catch(() => undefined);
    // Doing any ritual step re-plans the nudges, so "we missed you" never follows an active day.
    cleanups.push(
      useProgressStore.subscribe((s, prev) => {
        if (s.streak.lastActiveDay !== prev.streak.lastActiveDay || s.streak.current !== prev.streak.current) void syncNudges();
      }),
    );
    const appStateSub = AppState.addEventListener('change', (next) => {
      // Leaving the app is the natural moment to save: a quiet backup if anything changed.
      if (next === 'background' && auth.mode === 'supabase' && useUserStore.getState().auth.status === 'authenticated') autoBackup();
      if (next !== 'active') return;
      getNotificationPermission()
        .then(() => Promise.all([syncReminders(), syncNudges()]))
        .catch(() => undefined);
      purchases
        .refresh()
        .then((snapshot) => useSubscriptionStore.getState().applySnapshot(snapshot))
        .catch(() => undefined);
    });
    cleanups.push(() => appStateSub.remove());

    // Notification taps (cold start and while running).
    if (Platform.OS !== 'web') {
      openFromNotification(Notifications.getLastNotificationResponse());
      const responseSub = Notifications.addNotificationResponseReceivedListener(openFromNotification);
      cleanups.push(() => responseSub.remove());
    }

    return () => cleanups.forEach((c) => c());
  }, [ready]);
}
