import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { AppState, Platform } from 'react-native';
import { config } from '@/lib/config';
import { createId } from '@/lib/id';
import { activeRegion } from '@/lib/region';
import { supabase } from './supabase';

/**
 * Tiny product-analytics client. Events go to the `events` table in your Supabase
 * database, where you can analyse them with SQL (see docs/PRODUCTION.md and the
 * `analytics.*` views). Nothing personal is sent: no affirmation, journal or vision
 * text — only the event name, a few small properties, platform, app version and country.
 *
 * Events are queued on the device and sent in batches, so the app keeps working offline.
 * In Demo Mode (no Supabase keys) events are only printed in development.
 */
export type AnalyticsEvent =
  | 'app_open'
  | 'onboarding_complete'
  | 'onboarding_wish'
  | 'tour_finished'
  | 'sign_in'
  | 'paywall_view'
  | 'purchase_success'
  | 'purchase_failed'
  | 'restore_success'
  | 'ritual_complete'
  | 'chant_complete'
  | 'affirmation_created'
  | 'vision_item_added'
  | 'journal_entry_added'
  | 'recording_saved'
  | 'voice_streak_day'
  | 'affirmation_affirmed'
  | 'meditation_started'
  | 'streak_milestone'
  | 'backup_created'
  | 'backup_restored';

type Props = Record<string, string | number | boolean | null>;

interface QueuedEvent {
  name: AnalyticsEvent;
  props: Props;
  client_ts: string;
}

const QUEUE_KEY = 'analytics.queue.v1';
const ANON_KEY = 'analytics.anonId.v1';
const MAX_QUEUE = 500;
const BATCH = 50;
const FLUSH_DELAY_MS = 15_000;

let queue: QueuedEvent[] = [];
let anonId: string | null = null;
let loaded: Promise<void> | null = null;
let flushing = false;
let timer: ReturnType<typeof setTimeout> | null = null;

const appVersion = Constants.expoConfig?.version ?? null;

function load() {
  loaded ??= (async () => {
    try {
      const [savedQueue, savedAnon] = await Promise.all([AsyncStorage.getItem(QUEUE_KEY), AsyncStorage.getItem(ANON_KEY)]);
      const parsed = savedQueue ? (JSON.parse(savedQueue) as QueuedEvent[]) : [];
      queue = [...parsed, ...queue].slice(-MAX_QUEUE);
      anonId = savedAnon;
      if (!anonId) {
        anonId = createId();
        await AsyncStorage.setItem(ANON_KEY, anonId);
      }
    } catch {
      anonId ??= createId();
    }
  })();
  return loaded;
}

const save = () => AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue)).catch(() => undefined);

function scheduleFlush(delay = FLUSH_DELAY_MS) {
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    void flush();
  }, delay);
}

/** Records an event. Safe to call anywhere, any time; never throws. */
export function track(name: AnalyticsEvent, props: Props = {}) {
  if (__DEV__) console.log('[analytics]', name, props);
  if (!supabase) return;
  queue.push({ name, props, client_ts: new Date().toISOString() });
  if (queue.length > MAX_QUEUE) queue = queue.slice(-MAX_QUEUE);
  void load().then(save);
  scheduleFlush();
}

/** Sends queued events. Failed batches stay queued and are retried later. */
export async function flush() {
  if (!supabase || flushing) return;
  flushing = true;
  try {
    await load();
    while (queue.length > 0) {
      const batch = queue.slice(0, BATCH);
      const country = activeRegion();
      const rows = batch.map((e) => ({
        anon_id: anonId,
        name: e.name,
        // Tags test builds so SQL reports can leave them out (see analytics.prod_events).
        props: { ...e.props, app_env: config.appEnv },
        client_ts: e.client_ts,
        platform: Platform.OS,
        app_version: appVersion,
        country,
      }));
      const { error } = await supabase.from('events').insert(rows);
      if (error) {
        if (__DEV__) console.warn('[analytics] flush failed', error.message);
        break;
      }
      queue = queue.slice(batch.length);
      await save();
    }
  } catch (e) {
    if (__DEV__) console.warn('[analytics] flush failed', e);
  } finally {
    flushing = false;
  }
}

/** The random install id (not tied to the person). */
export async function getAnonId() {
  await load();
  return anonId as string;
}

if (supabase && Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'background') void flush();
  });
}
