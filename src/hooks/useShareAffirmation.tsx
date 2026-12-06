import { useCallback, useRef, useState } from 'react';
import { Alert, Platform, Share, StyleSheet, View, type HostInstance } from 'react-native';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';
import { SHARE_CARD_HEIGHT, SHARE_CARD_WIDTH, ShareCard } from '@/components/affirmation/ShareCard';
import type { AffirmationFont } from '@/constants/theme';
import type { BackgroundTheme } from '@/types';

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

/**
 * Renders an off-screen story card, captures it as a 1080×1920 PNG and opens the system share
 * sheet (Instagram Stories, WhatsApp Status, Messages…). Render `element` somewhere on screen.
 */
export function useShareAffirmation(theme: BackgroundTheme, font: AffirmationFont) {
  const ref = useRef<HostInstance>(null);
  const [text, setText] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);

  const share = useCallback(
    async (affirmationText: string) => {
      if (sharing) return;
      setSharing(true);
      setText(affirmationText);
      try {
        await nextFrame();
        await nextFrame();
        if (Platform.OS === 'web' || !(await Sharing.isAvailableAsync()) || !ref.current) {
          await Share.share({ message: `“${affirmationText}”` });
          return;
        }
        const uri = await captureRef(ref, {
          format: 'png',
          quality: 1,
          result: 'tmpfile',
          width: 1080,
          height: 1920,
        });
        await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Share affirmation', UTI: 'public.png' });
      } catch (e) {
        if (__DEV__) console.warn('[share] failed', e);
        Alert.alert('Could not share', 'Please try again.');
      } finally {
        setSharing(false);
        setText(null);
      }
    },
    [sharing],
  );

  const element = text ? (
    <View style={styles.offscreen} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <ShareCard ref={ref} text={text} theme={theme} font={font} />
    </View>
  ) : null;

  return { share, sharing, element };
}

const styles = StyleSheet.create({
  // Laid out but positioned outside the viewport so it never flashes on screen.
  offscreen: { position: 'absolute', left: -SHARE_CARD_WIDTH * 3, top: 0, width: SHARE_CARD_WIDTH, height: SHARE_CARD_HEIGHT },
});
