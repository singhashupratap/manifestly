import { StyleSheet, View } from 'react-native';
import { BookOpen, Flame, Headphones, Image as ImageIcon, Sparkles, Trophy } from 'lucide-react-native';
import { useShallow } from 'zustand/react/shallow';
import { AppText } from '@/components/ui';
import { radii, spacing } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useJournalStore } from '@/store/useJournalStore';
import { selectDisplayStreak, useProgressStore } from '@/store/useProgressStore';
import { useVisionStore } from '@/store/useVisionStore';

/** Practice stats: streaks, listening time, sessions, affirmations, journal and vision counts. */
export function StatsGrid() {
  const { colors } = useAppTheme();
  const streak = useProgressStore(selectDisplayStreak);
  const { longest, stats } = useProgressStore(useShallow((s) => ({ longest: s.streak.longest, stats: s.stats })));
  const journalCount = useJournalStore((s) => Object.keys(s.entries).length);
  const photoCount = useVisionStore((s) => s.boards.reduce((n, b) => n + b.items.length, 0));
  const minutes = Math.round(stats.listeningSeconds / 60);

  const tiles = [
    { Icon: Flame, value: streak, label: 'Day streak', tint: '#F08A5D' },
    { Icon: Trophy, value: longest, label: 'Best streak', tint: '#D4A537' },
    { Icon: Headphones, value: minutes, label: 'Minutes listened', tint: colors.primary },
    { Icon: Sparkles, value: stats.affirmationsViewed, label: 'Affirmations', tint: '#C77DBA' },
    { Icon: BookOpen, value: journalCount, label: 'Journal entries', tint: '#5DA9E9' },
    { Icon: ImageIcon, value: photoCount, label: 'Vision photos', tint: '#3FA77A' },
  ];

  return (
    <View style={styles.grid}>
      {tiles.map(({ Icon, value, label, tint }) => (
        <View key={label} style={[styles.tile, { backgroundColor: colors.surface, borderColor: colors.border }]} accessible accessibilityLabel={`${value} ${label}`}>
          <Icon size={18} color={tint} />
          <AppText variant="heading" style={styles.value}>
            {value.toLocaleString()}
          </AppText>
          <AppText variant="caption" tone="muted" numberOfLines={2} style={styles.label}>
            {label}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  label: { fontSize: 12, lineHeight: 16 },
  value: { fontSize: 24, lineHeight: 30, fontVariant: ['tabular-nums'] },
  tile: { flexBasis: '30%', flexGrow: 1, borderRadius: radii.lg, borderWidth: 1, padding: spacing.sm, paddingLeft: spacing.md, gap: 2 },
});
