import { useCallback } from 'react';
import { router } from 'expo-router';
import { haptic } from '@/services/haptics';
import type { GateResult, PaywallReason } from '@/types';

export function openPaywall(reason: PaywallReason) {
  router.push({ pathname: '/paywall', params: { reason } });
}

/**
 * Returns a guard for gated actions: `if (!guard(canAddPhoto(tier, n))) return;`
 * When access is denied it opens the paywall tailored to the reason.
 */
export function useGate() {
  return useCallback((gate: GateResult): boolean => {
    if (gate.allowed) return true;
    haptic.warning();
    openPaywall(gate.reason);
    return false;
  }, []);
}
