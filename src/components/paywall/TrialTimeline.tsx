import { StyleSheet, View } from 'react-native';
import { Bell, Crown, LockOpen } from 'lucide-react-native';
import { AppText } from '@/components/ui';
import { TRIAL_LENGTH_DAYS, TRIAL_REMINDER_DAY } from '@/constants/products';
import { spacing } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';

/** "Today → Day 5 → Day 7" trial explainer, shown on the trial paywall. */
export function TrialTimeline() {
  const { colors } = useAppTheme();
  const steps = [
    { Icon: LockOpen, title: 'Today', body: 'Instant full access to every ritual, theme and meditation.' },
    { Icon: Bell, title: `Day ${TRIAL_REMINDER_DAY}`, body: "We'll remind you that your trial is ending." },
    { Icon: Crown, title: `Day ${TRIAL_LENGTH_DAYS}`, body: 'Your subscription begins. Cancel anytime before.' },
  ];
  return (
    <View accessibilityRole="list">
      {steps.map(({ Icon, title, body }, i) => {
        const last = i === steps.length - 1;
        return (
          <View key={title} style={styles.row} accessibilityRole="text" accessibilityLabel={`${title}: ${body}`}>
            <View style={styles.rail}>
              <View style={[styles.dot, { backgroundColor: i === 0 ? colors.primary : colors.primarySoft }]}>
                <Icon size={16} color={i === 0 ? '#FFFFFF' : colors.primary} strokeWidth={2.2} />
              </View>
              {!last ? <View style={[styles.line, { backgroundColor: colors.primarySoft }]} /> : null}
            </View>
            <View style={[styles.text, !last && styles.textGap]}>
              <AppText variant="label">{title}</AppText>
              <AppText variant="caption" tone="muted">
                {body}
              </AppText>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md },
  rail: { alignItems: 'center', width: 34 },
  dot: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  line: { width: 2, flex: 1, minHeight: 18, marginVertical: 2 },
  text: { flex: 1, paddingTop: 6, gap: 2 },
  textGap: { paddingBottom: spacing.md },
});
