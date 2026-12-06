import { useColorScheme } from 'react-native';
import { palettes, radii, shadow, spacing, typography, type Palette } from '@/constants/theme';
import { useUserStore } from '@/store/useUserStore';

export interface AppTheme {
  scheme: 'light' | 'dark';
  colors: Palette;
  spacing: typeof spacing;
  radii: typeof radii;
  typography: typeof typography;
  shadow: typeof shadow;
}

/** Resolves the active palette from the user's appearance preference and the OS setting. */
export function useAppTheme(): AppTheme {
  const system = useColorScheme();
  const appearance = useUserStore((s) => s.preferences.appearance);
  const scheme: 'light' | 'dark' = appearance === 'system' ? (system === 'dark' ? 'dark' : 'light') : appearance;
  return { scheme, colors: palettes[scheme], spacing, radii, typography, shadow };
}
