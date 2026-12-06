import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { radii, spacing } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';

export interface GlassCardProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
  /** Use light glass on dark imagery regardless of app scheme. */
  tint?: 'auto' | 'light' | 'dark';
  intensity?: number;
}

/**
 * Soft glassmorphism card. Real blur on iOS; on Android a translucent fill is used instead,
 * since live blur there is costly and inconsistent across devices.
 */
export function GlassCard({ children, style, padded = true, tint = 'auto', intensity = 40 }: GlassCardProps) {
  const { colors, scheme } = useAppTheme();
  const resolved = tint === 'auto' ? scheme : tint;
  const fill = tint === 'auto' ? colors.glass : resolved === 'dark' ? 'rgba(20,16,36,0.38)' : 'rgba(255,255,255,0.55)';
  const border = tint === 'auto' ? colors.glassBorder : resolved === 'dark' ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.7)';

  return (
    <View style={[styles.card, { borderColor: border }, style]}>
      {Platform.OS === 'ios' ? (
        <BlurView intensity={intensity} tint={resolved === 'dark' ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
      ) : null}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: fill }]} />
      <View style={padded ? styles.padded : null}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radii.xl, overflow: 'hidden', borderWidth: 1 },
  padded: { padding: spacing.lg },
});
