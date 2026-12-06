import type { ReactNode } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { AppText, PressableScale } from '@/components/ui';
import { spacing } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';

export interface SettingsRowProps {
  icon: ReactNode;
  label: string;
  value?: string;
  onPress?: () => void;
  toggle?: { value: boolean; onChange: (v: boolean) => void };
  destructive?: boolean;
  trailing?: ReactNode;
}

export function SettingsRow({ icon, label, value, onPress, toggle, destructive, trailing }: SettingsRowProps) {
  const { colors } = useAppTheme();
  const content = (
    <View style={styles.row}>
      <View style={[styles.icon, { backgroundColor: destructive ? 'rgba(224,86,91,0.12)' : colors.primarySoft }]}>{icon}</View>
      <AppText variant="bodyMedium" color={destructive ? colors.danger : colors.text} style={styles.flex} numberOfLines={1}>
        {label}
      </AppText>
      {value ? (
        <AppText variant="caption" tone="muted" numberOfLines={1}>
          {value}
        </AppText>
      ) : null}
      {trailing}
      {toggle ? (
        <Switch
          value={toggle.value}
          onValueChange={toggle.onChange}
          trackColor={{ true: colors.primary, false: colors.border }}
          accessibilityLabel={label}
        />
      ) : onPress ? (
        <ChevronRight size={18} color={colors.textSubtle} />
      ) : null}
    </View>
  );
  if (!onPress || toggle) return content;
  return (
    <PressableScale onPress={onPress} hapticStyle="selection" accessibilityRole="button" accessibilityLabel={value ? `${label}, ${value}` : label} pressedScale={0.98}>
      {content}
    </PressableScale>
  );
}

/** Groups rows on a card with hairline separators. */
export function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  const { colors } = useAppTheme();
  const rows = (Array.isArray(children) ? children : [children]).filter(Boolean);
  return (
    <View style={styles.group}>
      <AppText variant="overline" tone="subtle" style={styles.groupTitle}>
        {title}
      </AppText>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        {rows.map((row, i) => (
          <View key={i} style={i > 0 ? [styles.separator, { borderTopColor: colors.border }] : null}>
            {row}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, minHeight: 56 },
  icon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  group: { gap: spacing.sm },
  groupTitle: { paddingHorizontal: spacing.xs },
  card: { borderRadius: 20, borderWidth: 1, overflow: 'hidden' },
  separator: { borderTopWidth: StyleSheet.hairlineWidth },
});
