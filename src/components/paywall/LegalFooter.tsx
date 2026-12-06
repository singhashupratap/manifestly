import { StyleSheet, View } from 'react-native';
import { AppText, PressableScale } from '@/components/ui';
import { HIT_SLOP, spacing } from '@/constants/theme';
import { openPrivacyPolicy, openTerms } from '@/services/links';

/** "Restore Purchases · Terms · Privacy" row required for App Store / Play review. */
export function LegalFooter({ onRestore, restoring = false }: { onRestore: () => void; restoring?: boolean }) {
  const links = [
    { label: restoring ? 'Restoring…' : 'Restore Purchases', onPress: onRestore, disabled: restoring },
    { label: 'Terms of Service', onPress: openTerms, disabled: false },
    { label: 'Privacy Policy', onPress: openPrivacyPolicy, disabled: false },
  ];
  return (
    <View style={styles.row}>
      {links.map((l, i) => (
        <View key={l.label} style={styles.item}>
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
            accessibilityLabel={l.label}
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
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.xs },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  link: { textDecorationLine: 'underline' },
});
