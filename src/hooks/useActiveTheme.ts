import { getTheme } from '@/constants/backgrounds';
import { canUseTheme } from '@/features/gating';
import { usePhotoThemeStore } from '@/store/usePhotoThemeStore';
import { useUserStore } from '@/store/useUserStore';
import type { BackgroundTheme } from '@/types';
import { useEntitlement } from './useEntitlement';

/**
 * The background theme to render. If the saved theme is premium and no longer unlocked
 * (trial ended), the default free theme is shown while the choice is kept, so it comes back
 * automatically if the user resubscribes.
 */
export function useActiveTheme(): BackgroundTheme {
  const themeId = useUserStore((s) => s.preferences.themeId);
  const { tier, ownedPacks } = useEntitlement();
  // Re-render when photo backgrounds load from disk or change.
  usePhotoThemeStore((s) => s.photos);
  const theme = getTheme(themeId);
  return canUseTheme(tier, theme, ownedPacks).allowed ? theme : getTheme(null);
}
