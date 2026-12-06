import { useColorScheme } from 'react-native';
import { palettes, radii, shadow, spacing, themedPalette, typography, type Palette } from '@/constants/theme';
import { useUserStore } from '@/store/useUserStore';
import type { BackgroundTheme } from '@/types';
import { useActiveTheme } from './useActiveTheme';

export interface AppTheme {
  scheme: 'light' | 'dark';
  colors: Palette;
  spacing: typeof spacing;
  radii: typeof radii;
  typography: typeof typography;
  shadow: typeof shadow;
  /** The background theme drawn behind every screen, or null when the plain palette is used. */
  backdrop: BackgroundTheme | null;
}

/**
 * Resolves the active palette. With "theme across the app" on (the default), it follows the
 * chosen background theme; otherwise the appearance preference and the OS setting.
 */
export function useAppTheme(): AppTheme {
  const system = useColorScheme();
  const appearance = useUserStore((s) => s.preferences.appearance);
  const everywhere = useUserStore((s) => s.preferences.themeEverywhere);
  const theme = useActiveTheme();
  if (everywhere) {
    const { scheme, colors } = themedPalette(theme);
    return { scheme, colors, spacing, radii, typography, shadow, backdrop: theme };
  }
  const scheme: 'light' | 'dark' = appearance === 'system' ? (system === 'dark' ? 'dark' : 'light') : appearance;
  return { scheme, colors: palettes[scheme], spacing, radii, typography, shadow, backdrop: null };
}
