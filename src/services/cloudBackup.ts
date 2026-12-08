import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { File, Paths } from 'expo-file-system';
import { Alert, Platform } from 'react-native';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { zustandStorage } from '@/lib/storage';
import { activeRegion, deviceLocale } from '@/lib/region';
import { useAffirmationStore } from '@/store/useAffirmationStore';
import { useAudioLibraryStore } from '@/store/useAudioLibraryStore';
import { useChantStore } from '@/store/useChantStore';
import { useVoiceStreakStore } from '@/store/useVoiceStreakStore';
import { useAffirmStore } from '@/store/useAffirmStore';
import { useJournalStore } from '@/store/useJournalStore';
import { usePhotoThemeStore } from '@/store/usePhotoThemeStore';
import { useProgressStore } from '@/store/useProgressStore';
import { useUserStore } from '@/store/useUserStore';
import { useVisionStore } from '@/store/useVisionStore';
import { track } from './analytics';
import { downloadMediaTo, listBackupMedia, mediaExists } from './mediaFiles';
import { syncReminders } from './notifications';
import { useReviewStore } from './review';
import { supabase } from './supabase';

/**
 * Cloud backup for signed-in customers.
 *
 * - App data (affirmations, journal, vision board, streaks, reminders, settings) is saved as
 *   one JSON document in the `user_backups` table.
 * - Photos and voice recordings are uploaded to the private `user-media` bucket under the
 *   customer's own folder; only files that changed since the last backup are uploaded.
 * - Backups run automatically (when the app goes to the background, at most once an hour,
 *   and only if something changed) and from Profile → Cloud backup.
 * - After signing in on a new phone the customer is offered a restore.
 *
 * Purchases are not part of the backup: Apple / Google own them and "Restore purchases" brings them back.
 */

const BUCKET = 'user-media';
const SCHEMA_VERSION = 1;
const AUTO_BACKUP_EVERY_MS = 60 * 60 * 1000;

/** Stores that make up a backup (the subscription snapshot is deliberately left out). */
const BACKED_UP_STORES = [
  useUserStore,
  useProgressStore,
  useAudioLibraryStore,
  useVisionStore,
  useJournalStore,
  useAffirmationStore,
  useChantStore,
  usePhotoThemeStore,
  useReviewStore,
  useVoiceStreakStore,
  useAffirmStore,
] as const;

const storeName = (s: (typeof BACKED_UP_STORES)[number]) => s.persist.getOptions().name as string;

interface BackupDocument {
  stores: Record<string, string>;
  media: string[];
}

export interface CloudBackupInfo {
  updatedAt: string;
  mediaCount: number;
  platform: string | null;
}

interface BackupState {
  lastBackupAt: number | null;
  /** Fingerprint of the data at the last backup, to skip backups when nothing changed. */
  lastFingerprint: string | null;
  /** Media already in the cloud: relative path -> size in bytes. */
  uploaded: Record<string, number>;
  /** Signed-in user these values belong to. */
  userId: string | null;
}

export const useBackupStore = create<BackupState>()(
  persist(() => ({ lastBackupAt: null, lastFingerprint: null, uploaded: {}, userId: null }) as BackupState, {
    name: 'backup.v1',
    version: 1,
    storage: zustandStorage,
  }),
);

export function resetBackupStore() {
  useBackupStore.setState({ lastBackupAt: null, lastFingerprint: null, uploaded: {}, userId: null });
}

/** The signed-in Supabase user's id, or null in Demo Mode / guest / signed out. */
async function currentUserId(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

export const isCloudBackupAvailable = () => supabase !== null;

function fingerprint(text: string) {
  let h = 5381;
  for (let i = 0; i < text.length; i += 1) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return `${text.length}:${h >>> 0}`;
}

const CONTENT_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  m4a: 'audio/mp4',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  caf: 'audio/x-caf',
  aac: 'audio/aac',
};
const contentType = (path: string) => CONTENT_TYPES[path.split('.').pop()?.toLowerCase() ?? ''] ?? 'application/octet-stream';

/** Keeps the customer's profile row (platform, version, country) fresh for SQL analysis. */
export async function touchProfile() {
  const userId = await currentUserId();
  if (!supabase || !userId) return;
  const user = useUserStore.getState().auth.user;
  await supabase
    .from('profiles')
    .upsert({
      id: userId,
      email: user?.email ?? null,
      display_name: useUserStore.getState().profile.firstName || user?.displayName || null,
      provider: user?.provider ?? null,
      platform: Platform.OS,
      app_version: Constants.expoConfig?.version ?? null,
      country: activeRegion(),
      locale: deviceLocale(),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone ?? null,
      last_seen_at: new Date().toISOString(),
    })
    .then(({ error }) => {
      if (error && __DEV__) console.warn('[backup] profile update failed', error.message);
    });
}

async function collectStores(): Promise<Record<string, string>> {
  const entries = await AsyncStorage.multiGet(BACKED_UP_STORES.map(storeName));
  const stores: Record<string, string> = {};
  for (const [key, value] of entries) if (value !== null) stores[key] = value;
  return stores;
}

let running: Promise<BackupResult> | null = null;

interface BackupOptions {
  /** Return early when nothing changed since the last backup. */
  onlyIfChanged?: boolean;
  /**
   * Replace a cloud backup this phone has never restored from or saved to (another phone's).
   * Without it such a backup is never overwritten, so a fresh install cannot wipe it.
   */
  replaceOtherDevice?: boolean;
}

export type BackupResult = { ok: true; skipped?: boolean; media: number } | { ok: false; message: string; needsChoice?: boolean };

/** Backs everything up now. */
export function backupNow(options: BackupOptions = {}): Promise<BackupResult> {
  running ??= runBackup(options).finally(() => {
    running = null;
  });
  return running;
}

async function runBackup({ onlyIfChanged = false, replaceOtherDevice = false }: BackupOptions): Promise<BackupResult> {
  if (!supabase) return { ok: false, message: 'Cloud backup is not set up for this build.' };
  const userId = await currentUserId();
  if (!userId) return { ok: false, message: 'Sign in with Apple, Google or email to back up your data.' };

  try {
    const state = useBackupStore.getState();
    if (state.userId !== userId && !replaceOtherDevice && (await getCloudBackupInfo()) !== null) {
      return { ok: false, needsChoice: true, message: 'This account already has a backup from another phone. Restore it, or replace it with this phone’s data.' };
    }
    // A different account signed in on this phone: nothing of theirs is in the cloud yet.
    const uploaded = state.userId === userId ? { ...state.uploaded } : {};
    const stores = await collectStores();
    const media = Platform.OS === 'web' ? [] : listBackupMedia();
    const print = fingerprint(JSON.stringify(stores) + media.map((m) => `${m.path}:${m.size}`).join('|'));
    if (onlyIfChanged && state.userId === userId && print === state.lastFingerprint) return { ok: true, skipped: true, media: media.length };

    // 1. Upload new or changed photos / recordings.
    for (const item of media) {
      if (uploaded[item.path] === item.size) continue;
      const bytes = await new File(Paths.document, item.path).arrayBuffer();
      const { error } = await supabase.storage
        .from(BUCKET)
        .upload(`${userId}/${item.path}`, bytes, { upsert: true, contentType: contentType(item.path) });
      if (error) throw new Error(error.message);
      uploaded[item.path] = item.size;
      useBackupStore.setState({ uploaded, userId });
    }

    // 2. Remove cloud copies of files deleted on this phone.
    const current = new Set(media.map((m) => m.path));
    const removed = Object.keys(uploaded).filter((p) => !current.has(p));
    if (removed.length > 0) {
      const { error } = await supabase.storage.from(BUCKET).remove(removed.map((p) => `${userId}/${p}`));
      if (!error) removed.forEach((p) => delete uploaded[p]);
    }

    // 3. Save the app data.
    const document: BackupDocument = { stores, media: media.map((m) => m.path) };
    const { error } = await supabase.from('user_backups').upsert({
      user_id: userId,
      data: document,
      schema_version: SCHEMA_VERSION,
      platform: Platform.OS,
      app_version: Constants.expoConfig?.version ?? null,
      media_count: media.length,
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);

    useBackupStore.setState({ lastBackupAt: Date.now(), lastFingerprint: print, uploaded, userId });
    track('backup_created', { media: media.length });
    return { ok: true, media: media.length };
  } catch (e) {
    if (__DEV__) console.warn('[backup] failed', e);
    return { ok: false, message: e instanceof Error ? e.message : 'Backup failed. Please try again.' };
  }
}

/** Runs a quiet backup if the last one is over an hour old and something changed. */
export function autoBackup() {
  const { lastBackupAt } = useBackupStore.getState();
  if (lastBackupAt !== null && Date.now() - lastBackupAt < AUTO_BACKUP_EVERY_MS) return;
  void backupNow({ onlyIfChanged: true });
}

/** The customer's cloud backup, if there is one. */
export async function getCloudBackupInfo(): Promise<CloudBackupInfo | null> {
  const userId = await currentUserId();
  if (!supabase || !userId) return null;
  const { data, error } = await supabase
    .from('user_backups')
    .select('updated_at, media_count, platform')
    .eq('user_id', userId)
    .maybeSingle();
  if (error || !data) return null;
  return { updatedAt: data.updated_at as string, mediaCount: (data.media_count as number) ?? 0, platform: (data.platform as string) ?? null };
}

export type RestoreResult = { ok: true; media: number; missing: number } | { ok: false; message: string };

/**
 * Replaces this phone's app data with the cloud backup and downloads its photos and
 * recordings. The current sign-in and purchases are kept.
 */
export async function restoreFromCloud(): Promise<RestoreResult> {
  if (!supabase) return { ok: false, message: 'Cloud backup is not set up for this build.' };
  const userId = await currentUserId();
  if (!userId) return { ok: false, message: 'Sign in to restore your backup.' };

  try {
    const { data, error } = await supabase.from('user_backups').select('data').eq('user_id', userId).maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return { ok: false, message: 'No backup found for this account yet.' };
    const document = data.data as BackupDocument;

    // 1. Download photos and recordings that are not on this phone.
    let missing = 0;
    const uploaded: Record<string, number> = {};
    const needed = Platform.OS === 'web' ? [] : document.media.filter((p) => !mediaExists(p));
    for (let i = 0; i < needed.length; i += 50) {
      const chunk = needed.slice(i, i + 50);
      const { data: signed } = await supabase.storage.from(BUCKET).createSignedUrls(
        chunk.map((p) => `${userId}/${p}`),
        60 * 10,
      );
      for (const [index, path] of chunk.entries()) {
        const url = signed?.[index]?.signedUrl;
        try {
          if (!url) throw new Error('missing');
          await downloadMediaTo(url, path);
        } catch {
          missing += 1;
        }
      }
    }
    if (Platform.OS !== 'web') for (const m of listBackupMedia()) if (document.media.includes(m.path)) uploaded[m.path] = m.size;

    // 2. Restore the app data, keeping who is signed in on this phone.
    const auth = useUserStore.getState().auth;
    const known = new Set(BACKED_UP_STORES.map(storeName));
    const pairs = Object.entries(document.stores).filter(([key]) => known.has(key));
    await AsyncStorage.multiSet(pairs);
    for (const store of BACKED_UP_STORES) await store.persist.rehydrate();
    useUserStore.setState({ auth });
    await syncReminders().catch(() => undefined);

    useBackupStore.setState({ lastBackupAt: Date.now(), lastFingerprint: null, uploaded, userId });
    track('backup_restored', { media: document.media.length, missing });
    return { ok: true, media: document.media.length - missing, missing };
  } catch (e) {
    if (__DEV__) console.warn('[backup] restore failed', e);
    return { ok: false, message: e instanceof Error ? e.message : 'Restore failed. Please try again.' };
  }
}

const formatDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return iso.slice(0, 10);
  }
};

/**
 * Right after signing in: if this account has a cloud backup this phone has not used yet
 * (e.g. a new or reset phone), offer to restore it; otherwise make the first backup.
 */
export async function afterSignIn(userId: string) {
  if (!supabase) return;
  void touchProfile();
  if (useBackupStore.getState().userId === userId) return autoBackup();
  const info = await getCloudBackupInfo().catch(() => null);
  if (!info) {
    void backupNow();
    return;
  }
  const media = info.mediaCount > 0 ? ` with ${info.mediaCount} photo${info.mediaCount === 1 ? '' : 's'} and recordings` : '';
  Alert.alert(
    'Welcome back ✨',
    `We found your backup from ${formatDate(info.updatedAt)}${media}. Restore it on this phone?`,
    [
      // The backup stays untouched; Profile → Cloud backup can restore or replace it later.
      { text: 'Not now', style: 'cancel' },
      {
        text: 'Restore',
        onPress: () => {
          void restoreFromCloud().then((result) => {
            if (result.ok) {
              const note = result.missing > 0 ? ` ${result.missing} file(s) could not be downloaded.` : '';
              Alert.alert('Restored', `Your affirmations, vision board, journal and streak are back.${note}`);
            } else Alert.alert('Restore failed', result.message);
          });
        },
      },
    ],
  );
}
