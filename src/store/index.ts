import { useEffect, useState } from 'react';
import { resetAffirmationStore, useAffirmationStore } from './useAffirmationStore';
import { resetAudioLibraryStore, useAudioLibraryStore } from './useAudioLibraryStore';
import { resetChantStore, useChantStore } from './useChantStore';
import { resetJournalStore, useJournalStore } from './useJournalStore';
import { resetPhotoThemeStore, usePhotoThemeStore } from './usePhotoThemeStore';
import { resetProgressStore, useProgressStore } from './useProgressStore';
import { resetBackupStore } from '@/services/cloudBackup';
import { useReviewStore } from '@/services/review';
import { useSubscriptionStore } from './useSubscriptionStore';
import { resetUserStore, useUserStore } from './useUserStore';
import { resetVisionStore, useVisionStore } from './useVisionStore';
import { resetTourStore, useTourStore } from './useTourStore';
import { resetVoiceStreakStore, useVoiceStreakStore } from './useVoiceStreakStore';
import { resetAffirmStore, useAffirmStore } from './useAffirmStore';

export * from './useAffirmationStore';
export * from './useAudioLibraryStore';
export * from './useChantStore';
export * from './useJournalStore';
export * from './usePhotoThemeStore';
export * from './useProgressStore';
export * from './useSubscriptionStore';
export * from './useUserStore';
export * from './useVisionStore';
export * from './useTourStore';
export * from './useVoiceStreakStore';
export * from './useAffirmStore';

const persistedStores = [
  useUserStore,
  useSubscriptionStore,
  useProgressStore,
  useAudioLibraryStore,
  useVisionStore,
  useJournalStore,
  useAffirmationStore,
  useChantStore,
  usePhotoThemeStore,
  useReviewStore,
  useTourStore,
  useVoiceStreakStore,
  useAffirmStore,
] as const;

const allHydrated = () => persistedStores.every((s) => s.persist.hasHydrated());

/** True once every persisted store has loaded from disk (gate the splash screen on this). */
export function useStoresHydrated(): boolean {
  const [hydrated, setHydrated] = useState(allHydrated);
  useEffect(() => {
    if (hydrated) return;
    const unsubs = persistedStores.map((s) => s.persist.onFinishHydration(() => setHydrated(allHydrated())));
    setHydrated(allHydrated());
    return () => unsubs.forEach((u) => u());
  }, [hydrated]);
  return hydrated;
}

/**
 * Wipes all local user data (Delete Account / Sign Out of a guest).
 * The subscription snapshot is kept: purchases belong to the store account and are
 * recovered through Restore Purchases; the demo override is cleared.
 */
export function resetAllStores() {
  resetUserStore();
  resetProgressStore();
  resetAudioLibraryStore();
  resetVisionStore();
  resetJournalStore();
  resetAffirmationStore();
  resetChantStore();
  resetPhotoThemeStore();
  resetBackupStore();
  resetTourStore();
  resetVoiceStreakStore();
  resetAffirmStore();
  useSubscriptionStore.getState().setDemoOverride(null);
}
