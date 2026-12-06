import { useEffect, useState } from 'react';
import { resetAudioLibraryStore, useAudioLibraryStore } from './useAudioLibraryStore';
import { resetJournalStore, useJournalStore } from './useJournalStore';
import { resetProgressStore, useProgressStore } from './useProgressStore';
import { useSubscriptionStore } from './useSubscriptionStore';
import { resetUserStore, useUserStore } from './useUserStore';
import { resetVisionStore, useVisionStore } from './useVisionStore';

export * from './useAudioLibraryStore';
export * from './useJournalStore';
export * from './useProgressStore';
export * from './useSubscriptionStore';
export * from './useUserStore';
export * from './useVisionStore';

const persistedStores = [
  useUserStore,
  useSubscriptionStore,
  useProgressStore,
  useAudioLibraryStore,
  useVisionStore,
  useJournalStore,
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
  useSubscriptionStore.getState().setDemoOverride(null);
}
