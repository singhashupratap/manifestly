import { StyleSheet, View } from 'react-native';
import { Check, Minus } from 'lucide-react-native';
import { AppText } from '@/components/ui';
import { radii, spacing } from '@/constants/theme';
import { COMPARISON_ROWS } from '@/features/gating';
import { useAppTheme } from '@/hooks/useAppTheme';

/** Free vs Pro feature table, generated from the gating matrix. */
export function ComparisonTable({ rows = COMPARISON_ROWS }: { rows?: typeof COMPARISON_ROWS } = {}) {
  const { colors } = useAppTheme();
  const cell = (value: string, pro: boolean) => {
    if (value === '✓') return <Check size={18} color={pro ? colors.primary : colors.success} strokeWidth={2.6} />;
    if (value === '—') return <Minus size={16} color={colors.textSubtle} />;
    return (
      <AppText variant="caption" align="center" tone={pro ? 'primary' : 'muted'} style={pro ? styles.bold : null}>
        {value}
      </AppText>
    );
  };
  return (
    <View style={[styles.table, { borderColor: colors.border, backgroundColor: colors.surface }]} accessibilityRole="summary">
      <View style={[styles.row, styles.headRow, { borderBottomColor: colors.border }]}>
        <AppText variant="overline" tone="subtle" style={styles.feature}>
          Feature
        </AppText>
        <View style={styles.col}>
          <AppText variant="overline" tone="subtle" align="center">
            Free
          </AppText>
        </View>
        <View style={[styles.col, styles.proHead, { backgroundColor: colors.primarySoft }]}>
          <AppText variant="overline" tone="primary" align="center">
            Pro
          </AppText>
        </View>
      </View>
      {rows.map((r, i) => (
        <View
          key={r.label}
          style={[styles.row, i < rows.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }]}
          accessible
          accessibilityLabel={`${r.label}: Free ${r.free === '—' ? 'not included' : r.free}, Pro ${r.pro === '✓' ? 'included' : r.pro}`}
        >
          <AppText variant="caption" style={styles.feature}>
            {r.label}
          </AppText>
          <View style={styles.col}>{cell(r.free, false)}</View>
          <View style={[styles.col, { backgroundColor: colors.primarySoft }]}>{cell(r.pro, true)}</View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  table: { borderRadius: radii.xl, borderWidth: 1, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'stretch', minHeight: 44 },
  headRow: { borderBottomWidth: StyleSheet.hairlineWidth, minHeight: 36 },
  feature: { flex: 1.4, paddingHorizontal: spacing.md, alignSelf: 'center' },
  col: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  proHead: { alignSelf: 'stretch' },
  bold: { fontFamily: 'Inter_600SemiBold' },
});
