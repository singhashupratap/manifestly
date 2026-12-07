import { StyleSheet, Text, View } from 'react-native';
import type { ErrorBoundaryProps } from 'expo-router';
import { PressableScale } from '@/components/ui/PressableScale';
import { palettes, radii, spacing } from '@/constants/theme';
import { sendFeedback } from '@/services/links';

const c = palettes.light;

/**
 * Shown instead of a blank or frozen screen if something crashes. Uses plain styles only,
 * so it still renders if fonts, stores or the theme are what failed. Data is never touched.
 */
export function ErrorScreen({ error, retry }: ErrorBoundaryProps) {
  if (__DEV__) console.error(error);
  return (
    <View style={styles.root} accessibilityRole="alert">
      <Text style={styles.emoji}>🌙</Text>
      <Text style={styles.title}>Something went wrong</Text>
      <Text style={styles.body}>Take a breath — your affirmations, photos and progress are safe. Let's try that again.</Text>
      <PressableScale onPress={() => void retry()} accessibilityRole="button" style={[styles.button, { backgroundColor: c.primary }]}>
        <Text style={[styles.buttonText, { color: c.onPrimary }]}>Try again</Text>
      </PressableScale>
      <PressableScale onPress={() => void sendFeedback()} accessibilityRole="button" style={styles.link}>
        <Text style={[styles.linkText, { color: c.primary }]}>Tell us what happened</Text>
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.md, backgroundColor: c.background },
  emoji: { fontSize: 48 },
  title: { fontSize: 22, fontWeight: '600', color: c.text, textAlign: 'center' },
  body: { fontSize: 16, lineHeight: 24, color: c.textMuted, textAlign: 'center' },
  button: { marginTop: spacing.md, alignSelf: 'stretch', height: 54, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 17, fontWeight: '600' },
  link: { padding: spacing.sm },
  linkText: { fontSize: 15, fontWeight: '600' },
});
