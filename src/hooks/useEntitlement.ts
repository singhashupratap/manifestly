import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import * as gates from '@/features/gating';
import { selectOwnedPacks, selectTier, useSubscriptionStore } from '@/store/useSubscriptionStore';
import type { PlanTier, ThemePackId } from '@/types';

export interface Entitlement {
  tier: PlanTier;
  isPro: boolean;
  isTrial: boolean;
  isFree: boolean;
  isDemoOverride: boolean;
  ownedPacks: ThemePackId[];
  expiresAt: string | null;
  willRenew: boolean;
}

/** Reactive plan state for screens. Pair with the pure gate functions in `features/gating`. */
export function useEntitlement(): Entitlement {
  const { tier, ownedPacks, snapshot, demoOverride } = useSubscriptionStore(
    useShallow((s) => ({
      tier: selectTier(s),
      ownedPacks: selectOwnedPacks(s),
      snapshot: s.snapshot,
      demoOverride: s.demoOverride,
    })),
  );
  return useMemo(
    () => ({
      tier,
      isPro: gates.hasPro(tier),
      isTrial: tier === 'trial',
      isFree: tier === 'free',
      isDemoOverride: demoOverride !== null,
      ownedPacks,
      expiresAt: demoOverride ? null : snapshot.expiresAt,
      willRenew: demoOverride ? demoOverride !== 'free' : snapshot.willRenew,
    }),
    [tier, ownedPacks, snapshot.expiresAt, snapshot.willRenew, demoOverride],
  );
}
