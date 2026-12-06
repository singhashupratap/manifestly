import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { CircleCheck, Crown, Play } from 'lucide-react-native';
import { AppText, PressableScale } from '@/components/ui';
import { radii, spacing } from '@/constants/theme';
import { MEDITATIONS, MEDITATION_CATEGORIES } from '@/data/meditations';
import { canPlayMeditation } from '@/features/gating';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useEntitlement } from '@/hooks/useEntitlement';
import { useAudioLibraryStore } from '@/store/useAudioLibraryStore';
import type { Meditation, MeditationCategoryId } from '@/types';

/** Guided meditations: category cards that filter the session list. */
export function MeditationLibrary() {
  const { colors } = useAppTheme();
  const { tier } = useEntitlement();
  const downloads = useAudioLibraryStore((s) => s.downloads);
  const [category, setCategory] = useState<MeditationCategoryId | null>(null);
  const sessions = category ? MEDITATIONS.filter((m) => m.category === category) : MEDITATIONS;

  // Locked sessions open too: free users hear a 60-second preview before the upsell.
  const open = (m: Meditation) => {
    router.push({ pathname: '/player/[id]', params: { id: m.id } });
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.grid}>
        {MEDITATION_CATEGORIES.map((c) => {
          const selected = category === c.id;
          return (
            <PressableScale
              key={c.id}
              onPress={() => setCategory(selected ? null : c.id)}
              hapticStyle="selection"
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`${c.title}${selected ? ', filter on' : ''}`}
              style={[styles.categoryWrap, selected && { borderColor: colors.primary }]}
            >
              <LinearGradient colors={c.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.category}>
                <AppText variant="heading" color={c.id === 'sleep' ? '#FFFFFF' : '#2A1F2E'}>
                  {c.title}
                </AppText>
                <AppText variant="caption" color={c.id === 'sleep' ? 'rgba(255,255,255,0.8)' : 'rgba(42,31,46,0.7)'}>
                  {c.subtitle}
                </AppText>
              </LinearGradient>
            </PressableScale>
          );
        })}
      </View>

      <AppText variant="overline" tone="subtle">
        {category ? MEDITATION_CATEGORIES.find((c) => c.id === category)?.title : 'All sessions'}
      </AppText>

      <View style={styles.list}>
        {sessions.map((m) => {
          const locked = !canPlayMeditation(tier, m).allowed;
          const cat = MEDITATION_CATEGORIES.find((c) => c.id === m.category)!;
          return (
            <PressableScale
              key={m.id}
              onPress={() => open(m)}
              accessibilityLabel={`${m.title}, ${Math.round(m.durationSec / 60)} minutes${locked ? ', Pro, free preview' : ''}`}
              style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <LinearGradient colors={cat.gradient} style={styles.thumb}>
                {locked ? <Crown size={18} color="#FFFFFF" /> : <Play size={18} color="#FFFFFF" fill="#FFFFFF" />}
              </LinearGradient>
              <View style={styles.flex}>
                <AppText variant="bodyMedium" numberOfLines={1}>
                  {m.title}
                </AppText>
                <AppText variant="caption" tone="muted" numberOfLines={1}>
                  {Math.round(m.durationSec / 60)} min · {m.description}
                </AppText>
              </View>
              {downloads[m.id] ? <CircleCheck size={18} color={colors.success} /> : null}
              {m.isFree && !locked ? (
                <AppText variant="caption" tone="primary">
                  Free
                </AppText>
              ) : locked ? (
                <AppText variant="caption" tone="muted">
                  Preview
                </AppText>
              ) : null}
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  categoryWrap: { width: '48.5%', borderRadius: radii.xl + 2, borderWidth: 2, borderColor: 'transparent' },
  category: { height: 96, borderRadius: radii.xl, padding: spacing.md, justifyContent: 'flex-end', gap: 2 },
  list: { gap: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.sm,
    paddingRight: spacing.md,
    borderRadius: radii.xl,
    borderWidth: 1,
  },
  thumb: { width: 52, height: 52, borderRadius: radii.lg, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: 2 },
});
