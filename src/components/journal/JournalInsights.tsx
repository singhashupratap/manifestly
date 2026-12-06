import { StyleSheet, View } from 'react-native';
import { BarChart3, Crown } from 'lucide-react-native';
import { AppText, GlassCard, PressableScale } from '@/components/ui';
import { radii, spacing } from '@/constants/theme';
import { canViewStreakInsights } from '@/features/gating';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useEntitlement } from '@/hooks/useEntitlement';
import { useGate } from '@/hooks/useGate';
import { addDays, fromDayKey } from '@/lib/dates';
import { lastNDays, useProgressStore } from '@/store/useProgressStore';
import type { JournalEntry } from '@/types';

/** Consecutive days with an entry, ending today (or yesterday if today is still blank). */
function journalStreak(days: ReadonlySet<string>, today: string): number {
  let cursor = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(cursor)) {
    n += 1;
    cursor = addDays(cursor, -1);
  }
  return n;
}

const CHART_DAYS = 14;

/** Streak insights (Pro). Free users see a teaser that opens the paywall. */
export function JournalInsights({ entries, today }: { entries: JournalEntry[]; today: string }) {
  const { colors } = useAppTheme();
  const { tier } = useEntitlement();
  const guard = useGate();
  const history = useProgressStore((s) => s.history);
  const longest = useProgressStore((s) => s.streak.longest);

  if (!canViewStreakInsights(tier).allowed) {
    return (
      <PressableScale onPress={() => guard(canViewStreakInsights(tier))} accessibilityRole="button" accessibilityLabel="Unlock streak insights with Pro">
        <GlassCard>
          <View style={styles.teaser}>
            <BarChart3 size={22} color={colors.primary} />
            <View style={styles.flex}>
              <AppText variant="bodyMedium">Streak insights</AppText>
              <AppText variant="caption" tone="muted">
                See your consistency, best streaks and journaling rhythm.
              </AppText>
            </View>
            <Crown size={18} color={colors.gold} />
          </View>
        </GlassCard>
      </PressableScale>
    );
  }

  const daySet = new Set(entries.map((e) => e.date));
  const month = today.slice(0, 7);
  const thisMonth = entries.filter((e) => e.date.startsWith(month)).length;
  const bars = lastNDays(history, CHART_DAYS, today);

  return (
    <GlassCard>
      <AppText variant="heading">Your rhythm</AppText>
      <View style={styles.stats}>
        <Stat value={journalStreak(daySet, today)} label="Journal streak" />
        <Stat value={thisMonth} label="Entries this month" />
        <Stat value={longest} label="Best ritual streak" />
      </View>
      <AppText variant="overline" tone="subtle" style={styles.chartLabel}>
        Ritual steps · last {CHART_DAYS} days
      </AppText>
      <View style={styles.chart} accessibilityLabel={`Ritual steps over the last ${CHART_DAYS} days`}>
        {bars.map((b) => (
          <View key={b.day} style={styles.barCol}>
            <View style={[styles.barTrack, { backgroundColor: colors.primarySoft }]}>
              <View style={[styles.bar, { height: `${(b.steps / 3) * 100}%`, backgroundColor: b.steps === 3 ? colors.gold : colors.primary }]} />
            </View>
            <AppText variant="caption" tone="subtle" style={styles.barDay}>
              {fromDayKey(b.day).toLocaleDateString(undefined, { weekday: 'narrow' })}
            </AppText>
          </View>
        ))}
      </View>
    </GlassCard>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.stat}>
      <AppText variant="title">{value}</AppText>
      <AppText variant="caption" tone="muted" align="center">
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  teaser: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1, gap: 2 },
  stats: { flexDirection: 'row', marginTop: spacing.md },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  chartLabel: { marginTop: spacing.lg, marginBottom: spacing.sm },
  chart: { flexDirection: 'row', height: 90, gap: 4, alignItems: 'flex-end' },
  barCol: { flex: 1, alignItems: 'center', gap: 4, height: '100%' },
  barTrack: { flex: 1, width: '100%', borderRadius: radii.sm, justifyContent: 'flex-end', overflow: 'hidden' },
  bar: { width: '100%', borderRadius: radii.sm },
  barDay: { fontSize: 10, lineHeight: 12 },
});
