import { useIsFocused } from 'expo-router';
import { useAppTheme } from '@/hooks/useAppTheme';
import { ThemeBackground } from './ThemeBackground';

/**
 * The chosen background theme behind a whole screen (when "Theme across the app" is on).
 * Place it as the first child of the screen's root view. Motion runs only while focused.
 */
export function ScreenBackdrop() {
  const { backdrop } = useAppTheme();
  const focused = useIsFocused();
  if (!backdrop) return null;
  return <ThemeBackground theme={backdrop} animated={focused} />;
}
