import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { AudioLines, CircleCheck, Clock, Crown, Play } from 'lucide-react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { AppText, PressableScale } from '@/components/ui';
import { radii, spacing } from '@/constants/theme';
import { MEDITATIONS, MEDITATION_CATEGORIES } from '@/data/meditations';
import { getSoundscape } from '@/data/soundscapes';
import { canPlayMeditation } from '@/features/gating';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useEntitlement } from '@/hooks/useEntitlement';
import { daySeed, toDayKey } from '@/lib/dates';
import { useAudioLibraryStore } from '@/store/useAudioLibraryStore';
import { usePlaybackStore } from '@/store/usePlaybackStore';
import type { Meditation, MeditationCategoryId } from '@/types';

const EMOJI: Record<MeditationCategoryId, string> = { morning: '☀️', anxiety: '🌿', sleep: '🌙', wealth: '💰' };
const DARK_CATEGORIES: MeditationCategoryId[] = ['sleep'];

/** The category that suits the time of day: mornings, calm afternoons, wealth evenings, sleep at night. */
function categoryForNow(hour = new Date().getHours()): MeditationCategoryId {
  if (hour >= 5 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 17) return 'anxiety';
  if (hour >= 17 && hour < 21) return 'wealth';
  return 'sleep';
}

const minutes = (m: Meditation) => Math.round(m.durationSec / 60);
const open = (m: Meditation) => router.push({ pathname: '/player/[id]', params: { id: m.id } });

/** Guided meditations: today's pick, category filter, and sessions grouped by category. */
export function MeditationLibrary() {
  const { colors } = useAppTheme();
  const { tier } = useEntitlement();
  const downloads = useAudioLibraryStore((s) => s.downloads);
  const playingId = usePlaybackStore((s) => (s.kind === 'meditation' && s.status !== 'idle' ? s.meditationId : null));
  const [category, setCategory] = useState<MeditationCategoryId | null>(null);

  const pick = useMemo(() => {
    const list = MEDITATIONS.filter((m) => m.category === categoryForNow());
    return list[daySeed(toDayKey()) % list.length];
  }, []);

  const sections = category ? MEDITATION_CATEGORIES.filter((c) => c.id === category) : MEDITATION_CATEGORIES;

  return (
    <View style={styles.wrap}>
      <TodaysPick meditation={pick} locked={!canPlayMeditation(tier, pick).allowed} />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll} contentContainerStyle={styles.filters}>
        <FilterPill label="All" selected={category === null} onPress={() => setCategory(null)} />
        {MEDITATION_CATEGORIES.map((c) => (
          <FilterPill
            key={c.id}
            label={`${EMOJI[c.id]} ${c.title}`}
            selected={category === c.id}
            onPress={() => setCategory(category === c.id ? null : c.id)}
            gradient={c.gradient}
            dark={DARK_CATEGORIES.includes(c.id)}
          />
        ))}
      </ScrollView>

      {sections.map((c) => {
        const sessions = MEDITATIONS.filter((m) => m.category === c.id);
        return (
          <Animated.View key={c.id} entering={FadeInDown.duration(300)} style={styles.section}>
            <View style={styles.sectionHeader}>
              <AppText variant="heading">
                {EMOJI[c.id]} {c.title}
              </AppText>
              <AppText variant="caption" tone="muted">
                {c.subtitle} · {sessions.length} sessions
              </AppText>
            </View>
            <View style={[styles.list, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {sessions.map((m, i) => (
                <SessionRow
                  key={m.id}
                  meditation={m}
                  gradient={c.gradient}
                  locked={!canPlayMeditation(tier, m).allowed}
                  downloaded={!!downloads[m.id]}
                  playing={playingId === m.id}
                  divider={i < sessions.length - 1}
                />
              ))}
            </View>
          </Animated.View>
        );
      })}
    </View>
  );
}

function TodaysPick({ meditation, locked }: { meditation: Meditation; locked: boolean }) {
  const cat = MEDITATION_CATEGORIES.find((c) => c.id === meditation.category)!;
  const dark = DARK_CATEGORIES.includes(cat.id);
  const fg = dark ? '#FFFFFF' : '#2A1F2E';
  const fgMuted = dark ? 'rgba(255,255,255,0.78)' : 'rgba(42,31,46,0.72)';
  return (
    <PressableScale
      onPress={() => open(meditation)}
      accessibilityRole="button"
      accessibilityLabel={`Today's pick: ${meditation.title}, ${minutes(meditation)} minutes${locked ? ', free preview' : ''}`}
      style={styles.pickWrap}
    >
      <LinearGradient colors={cat.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.pick}>
        <AppText style={styles.pickEmoji}>{EMOJI[cat.id]}</AppText>
        <AppText variant="overline" color={fgMuted}>
          Today's pick · {cat.title}
        </AppText>
        <AppText variant="title" color={fg}>
          {meditation.title}
        </AppText>
        <AppText variant="body" color={fgMuted} numberOfLines={2}>
          {meditation.description}
        </AppText>
        <View style={styles.pickFooter}>
          <View style={[styles.playButton, { backgroundColor: fg }]}>
            <Play size={20} color={dark ? '#241A2C' : '#FFFFFF'} fill={dark ? '#241A2C' : '#FFFFFF'} style={styles.playIcon} />
          </View>
          <View style={styles.flex}>
            <AppText variant="label" color={fg}>
              {locked ? 'Play 1-min preview' : 'Play now'}
            </AppText>
            <AppText variant="caption" color={fgMuted}>
              {minutes(meditation)} min · {getSoundscape(meditation.bedSoundscapeId).title}
            </AppText>
          </View>
          {locked ? <Crown size={18} color={fg} /> : null}
        </View>
      </LinearGradient>
    </PressableScale>
  );
}

function FilterPill({
  label,
  selected,
  onPress,
  gradient,
  dark,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  gradient?: readonly [string, string, ...string[]];
  dark?: boolean;
}) {
  const { colors } = useAppTheme();
  const textColor = selected && gradient ? (dark ? '#FFFFFF' : '#2A1F2E') : selected ? colors.onPrimary : colors.text;
  return (
    <PressableScale
      onPress={onPress}
      hapticStyle="selection"
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      style={[styles.pillWrap, { borderColor: selected ? 'transparent' : colors.border, backgroundColor: selected && !gradient ? colors.primary : colors.surface }]}
    >
      {selected && gradient ? <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} /> : null}
      <AppText variant="label" color={textColor}>
        {label}
      </AppText>
    </PressableScale>
  );
}

function SessionRow({
  meditation: m,
  gradient,
  locked,
  downloaded,
  playing,
  divider,
}: {
  meditation: Meditation;
  gradient: readonly [string, string, ...string[]];
  locked: boolean;
  downloaded: boolean;
  playing: boolean;
  divider: boolean;
}) {
  const { colors } = useAppTheme();
  return (
    <PressableScale
      onPress={() => open(m)}
      accessibilityLabel={`${m.title}, ${minutes(m)} minutes${locked ? ', Pro, free 1-minute preview' : m.isFree ? ', free' : ''}${playing ? ', now playing' : ''}`}
      style={[styles.row, divider && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }]}
    >
      <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.thumb}>
        {playing ? (
          <AudioLines size={20} color="#FFFFFF" />
        ) : (
          <Play size={18} color="#FFFFFF" fill="#FFFFFF" style={styles.playIcon} />
        )}
      </LinearGradient>
      <View style={styles.flex}>
        <AppText variant="bodyMedium" numberOfLines={1} color={playing ? colors.primary : undefined}>
          {m.title}
        </AppText>
        <View style={styles.meta}>
          <Clock size={12} color={colors.textSubtle} />
          <AppText variant="caption" tone="muted" numberOfLines={1} style={styles.flexShrink}>
            {minutes(m)} min · {getSoundscape(m.bedSoundscapeId).title}
          </AppText>
        </View>
      </View>
      {downloaded ? <CircleCheck size={18} color={colors.success} /> : null}
      {locked ? (
        <View style={[styles.badge, { backgroundColor: colors.goldSoft }]}>
          <Crown size={12} color={colors.gold} />
          <AppText variant="caption" color={colors.gold}>
            Preview
          </AppText>
        </View>
      ) : m.isFree ? (
        <View style={[styles.badge, { backgroundColor: colors.primarySoft }]}>
          <AppText variant="caption" tone="primary">
            Free
          </AppText>
        </View>
      ) : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.lg },
  pickWrap: { borderRadius: radii.xxl, overflow: 'hidden' },
  pick: { padding: spacing.lg, gap: spacing.xs, minHeight: 210 },
  pickEmoji: { position: 'absolute', right: spacing.lg, top: spacing.md, fontSize: 44, lineHeight: 54, opacity: 0.9 },
  pickFooter: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm },
  playButton: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  playIcon: { marginLeft: 2 },
  filterScroll: { marginHorizontal: -spacing.lg, flexGrow: 0 },
  filters: { gap: spacing.xs, paddingHorizontal: spacing.lg },
  pillWrap: { height: 40, paddingHorizontal: spacing.md, borderRadius: radii.pill, borderWidth: 1, justifyContent: 'center', overflow: 'hidden' },
  section: { gap: spacing.sm },
  sectionHeader: { gap: 2, paddingHorizontal: spacing.xxs },
  list: { borderRadius: radii.xl, borderWidth: 1, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.sm, paddingRight: spacing.md },
  thumb: { width: 48, height: 48, borderRadius: radii.lg, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: 2 },
  flexShrink: { flexShrink: 1 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: spacing.xs, paddingVertical: 2, borderRadius: radii.pill },
});
