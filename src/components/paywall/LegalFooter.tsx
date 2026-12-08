import { StyleSheet, View } from 'react-native';
import { AppText, PressableScale } from '@/components/ui';
import { HIT_SLOP, spacing } from '@/constants/theme';
import { openPrivacyPolicy, openTerms } from '@/services/links';

/** "Restore Purchases · Terms · Privacy" row required for App Store / Play review. */
export function LegalFooter({ onRestore, restoring = false }: { onRestore: () => void; restoring?: boolean }) {
  const links = [
    // Short labels keep the row on one line (a wrapped row left a stray "·").
    { key: 'restore', label: restoring ? 'Restoring…' : 'Restore', a11y: 'Restore Purchases', onPress: onRestore, disabled: restoring },
    { key: 'terms', label: 'Terms', a11y: 'Terms of Service', onPress: openTerms, disabled: false },
    { key: 'privacy', label: 'Privacy', a11y: 'Privacy Policy', onPress: openPrivacyPolicy, disabled: false },
  ];
  return (
    <View style={styles.row}>
      {links.map((l, i) => (
        <View key={l.key} style={styles.item}>
          {i > 0 ? (
            <AppText variant="caption" tone="subtle">
              ·
            </AppText>
          ) : null}
          <PressableScale
            onPress={l.onPress}
            disabled={l.disabled}
            hitSlop={HIT_SLOP}
            hapticStyle="selection"
            accessibilityRole="link"
            accessibilityLabel={l.a11y}
          >
            <AppText variant="caption" tone="muted" style={styles.link}>
              {l.label}
            </AppText>
          </PressableScale>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.sm },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  link: { textDecorationLine: 'underline' },
});
