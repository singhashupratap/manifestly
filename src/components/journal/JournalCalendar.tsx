import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { ChevronLeft, ChevronRight, Lock } from 'lucide-react-native';
import { AppText, GlassCard, IconButton, PressableScale } from '@/components/ui';
import { radii, spacing } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';
import { toDayKey } from '@/lib/dates';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export interface JournalCalendarProps {
  /** First day of the displayed month, `YYYY-MM-01`. */
  month: string;
  onChangeMonth: (month: string) => void;
  selected: string;
  onSelect: (day: string) => void;
  /** Days with an entry. */
  entryDays: ReadonlySet<string>;
  /** Days the plan hides (free history limit). */
  isLocked: (day: string) => boolean;
  today: string;
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  return toDayKey(new Date(y, m - 1 + delta, 1));
}

export function monthOf(day: string): string {
  return `${day.slice(0, 7)}-01`;
}

/** Month grid: dots mark days with entries, locks mark history hidden on the free plan. */
export function JournalCalendar({ month, onChangeMonth, selected, onSelect, entryDays, isLocked, today }: JournalCalendarProps) {
  const { colors } = useAppTheme();
  const [y, m] = month.split('-').map(Number);
  const label = new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const canGoNext = month < monthOf(today);

  const cells = useMemo(() => {
    const lead = new Date(y, m - 1, 1).getDay();
    const count = new Date(y, m, 0).getDate();
    const out: (string | null)[] = Array.from({ length: lead }, () => null);
    for (let d = 1; d <= count; d++) out.push(toDayKey(new Date(y, m - 1, d)));
    while (out.length % 7 !== 0) out.push(null);
    return out;
  }, [y, m]);

  return (
    <GlassCard>
      <View style={styles.header}>
        <IconButton icon={<ChevronLeft size={20} color={colors.text} />} variant="plain" onPress={() => onChangeMonth(shiftMonth(month, -1))} accessibilityLabel="Previous month" />
        <AppText variant="heading">{label}</AppText>
        <IconButton
          icon={<ChevronRight size={20} color={canGoNext ? colors.text : colors.textSubtle} />}
          variant="plain"
          onPress={() => canGoNext && onChangeMonth(shiftMonth(month, 1))}
          disabled={!canGoNext}
          accessibilityLabel="Next month"
        />
      </View>
      <View style={styles.grid}>
        {WEEKDAYS.map((w, i) => (
          <View key={`w${i}`} style={styles.cell}>
            <AppText variant="caption" tone="subtle">
              {w}
            </AppText>
          </View>
        ))}
        {cells.map((day, i) => {
          if (!day) return <View key={`e${i}`} style={styles.cell} />;
          const future = day > today;
          const isSelected = day === selected;
          const locked = isLocked(day);
          const hasEntry = entryDays.has(day);
          return (
            <View key={day} style={styles.cell}>
              <PressableScale
                onPress={() => onSelect(day)}
                disabled={future}
                hapticStyle="selection"
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected, disabled: future }}
                accessibilityLabel={`${new Date(day + 'T12:00:00').toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}${hasEntry ? ', has entry' : ''}${locked ? ', locked' : ''}`}
                style={[
                  styles.day,
                  isSelected && { backgroundColor: colors.primary },
                  !isSelected && day === today && { borderColor: colors.primary, borderWidth: 1.5 },
                ]}
              >
                <AppText
                  variant="bodyMedium"
                  color={isSelected ? colors.onPrimary : future ? colors.textSubtle : locked ? colors.textMuted : colors.text}
                >
                  {Number(day.slice(8))}
                </AppText>
                {locked && hasEntry ? (
                  <Lock size={9} color={isSelected ? colors.onPrimary : colors.textMuted} />
                ) : hasEntry ? (
                  <View style={[styles.dot, { backgroundColor: isSelected ? colors.onPrimary : colors.gold }]} />
                ) : (
                  <View style={styles.dotSpace} />
                )}
              </PressableScale>
            </View>
          );
        })}
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, alignItems: 'center', paddingVertical: 2 },
  day: { width: 40, height: 44, borderRadius: radii.md, alignItems: 'center', justifyContent: 'center', gap: 2 },
  dot: { width: 5, height: 5, borderRadius: 3 },
  dotSpace: { height: 5 },
});
