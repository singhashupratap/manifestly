import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useUserStore } from '@/store/useUserStore';

/** Subtle tactile feedback that respects the user's Haptics preference. */
const enabled = () => Platform.OS !== 'web' && useUserStore.getState().preferences.hapticsEnabled;
const safe = (fn: () => Promise<void>) => {
  if (!enabled()) return;
  fn().catch(() => undefined);
};

export const haptic = {
  selection: () => safe(() => Haptics.selectionAsync()),
  light: () => safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  medium: () => safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  soft: () => safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft)),
  success: () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warning: () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  error: () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
};
