import { forwardRef } from 'react';
import { StyleSheet, View, type HostInstance } from 'react-native';
import { ThemeBackground } from '@/components/backgrounds/ThemeBackground';
import { Logo } from '@/components/brand/Logo';
import { AppText } from '@/components/ui';
import { spacing, type AffirmationFont } from '@/constants/theme';
import { config } from '@/lib/config';
import type { BackgroundTheme } from '@/types';
import { AffirmationText } from './AffirmationText';

export const SHARE_CARD_WIDTH = 360;
export const SHARE_CARD_HEIGHT = 640; // 9:16 story format; captured at 1080×1920.

/** Clean story-format image of an affirmation for Instagram / WhatsApp Stories. */
export const ShareCard = forwardRef<HostInstance, { text: string; theme: BackgroundTheme; font: AffirmationFont }>(
  function ShareCard({ text, theme, font }, ref) {
    return (
      <View ref={ref} collapsable={false} style={styles.card}>
        <ThemeBackground theme={theme} animated={false} />
        <View style={styles.content}>
          <AffirmationText text={text} font={font} color={theme.textColor} scale={1.05} />
        </View>
        <View style={styles.brand}>
          <Logo size={22} color={theme.textColor} />
          <AppText variant="label" color={theme.mutedTextColor}>
            {config.appName}
          </AppText>
        </View>
      </View>
    );
  },
);

const styles = StyleSheet.create({
  card: { width: SHARE_CARD_WIDTH, height: SHARE_CARD_HEIGHT, overflow: 'hidden' },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xxl },
  brand: {
    position: 'absolute',
    bottom: spacing.xxl,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
});
