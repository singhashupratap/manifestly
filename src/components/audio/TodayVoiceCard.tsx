import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Check, Pause, Play } from 'lucide-react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { AppText, PressableScale } from '@/components/ui';
import { radii, shadow, spacing } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';
import { addDays, daySeed, formatDuration, fromDayKey, toDayKey } from '@/lib/dates';
import { haptic } from '@/services/haptics';
import { useUserStore } from '@/store/useUserStore';
import { currentVoiceStreak, nextVoiceBadge, useVoiceStreakStore } from '@/store/useVoiceStreakStore';
import type { VoiceRecording } from '@/types';

/** The recording to play today: changes once a day, same pick all day. */
export function todaysRecording(recordings: VoiceRecording[]): VoiceRecording | null {
  if (recordings.length === 0) return null;
  return recordings[daySeed() % recordings.length];
}

const lengthOf = (r: VoiceRecording) => ((r.trimEndMs ?? r.durationMs) - (r.trimStartMs ?? 0)) / 1000;

/** "Today's voice" hero card, the streak with this week's days, and the next badge. */
export function TodayVoiceCard({ recording, playing, onPlay }: { recording: VoiceRecording; playing: boolean; onPlay: () => void }) {
  const { colors } = useAppTheme();
  const firstName = useUserStore((s) => s.profile.firstName);
  const days = useVoiceStreakStore((s) => s.days);
  const today = toDayKey();
  const streak = currentVoiceStreak(days, today);
  const doneToday = days.includes(today);
  const badge = nextVoiceBadge(streak);

  // Monday-first week containing today.
  const offset = (fromDayKey(today).getDay() + 6) % 7;
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - offset));
  const listened = new Set(days);

  return (
    <View style={styles.wrap}>
      <LinearGradient colors={['#7C6CF2', '#B59CF6']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.hero, shadow(2, '#7C6CF2')]}>
        <View style={styles.flex}>
          <AppText variant="overline" color="rgba(255,255,255,0.85)">
            {doneToday ? "Today's voice ✓" : "Today's voice"}
          </AppText>
          <AppText variant="title" color="#FFFFFF" style={styles.heroTitle} numberOfLines={1}>
            {firstName ? `Hear yourself, ${firstName}` : 'Hear yourself'}
          </AppText>
          <AppText variant="caption" color="rgba(255,255,255,0.9)" numberOfLines={2}>
            {recording.script ? `“${recording.script}”` : recording.title} · {formatDuration(lengthOf(recording))}
          </AppText>
        </View>
        <PressableScale
          onPress={() => {
            haptic.medium();
            onPlay();
          }}
          pressedScale={0.9}
          accessibilityLabel={`${playing ? 'Pause' : 'Play'} today's voice: ${recording.title}`}
          style={styles.heroPlay}
        >
          {playing ? <Pause size={24} color="#7C6CF2" fill="#7C6CF2" /> : <Play size={24} color="#7C6CF2" fill="#7C6CF2" style={styles.playNudge} />}
        </PressableScale>
      </LinearGradient>

      <View style={[styles.streakCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.streakTop}>
          <AppText style={styles.flame}>{streak > 0 ? '🔥' : '🎧'}</AppText>
          <View style={styles.flex}>
            <AppText variant="heading">{streak === 0 ? 'Start your voice streak' : streak === 1 ? '1 day of hearing yourself' : `${streak} days of hearing yourself`}</AppText>
            <AppText variant="caption" tone="muted">
              {!doneToday
                ? streak === 0
                  ? "Play today's voice to begin. It takes a few seconds"
                  : 'Play today\'s voice to keep it going'
                : badge
                  ? `${badge - streak} more ${badge - streak === 1 ? 'day' : 'days'} to your ${badge}-day badge 🏅`
                  : 'Every badge earned. Legend! 🏆'}
            </AppText>
          </View>
        </View>
        <View style={styles.week} accessibilityLabel={`This week: listened on ${week.filter((d) => listened.has(d)).length} of 7 days`}>
          {week.map((d) => {
            const ok = listened.has(d);
            const isToday = d === today;
            const label = fromDayKey(d).toLocaleDateString(undefined, { weekday: 'narrow' });
            return (
              <View key={d} style={styles.day}>
                <View
                  style={[
                    styles.dot,
                    { borderColor: colors.border, backgroundColor: colors.surface },
                    ok && { backgroundColor: colors.primary, borderColor: colors.primary },
                    !ok && isToday && { borderColor: colors.primary, borderStyle: 'dashed', borderWidth: 2 },
                  ]}
                >
                  {ok ? <Check size={16} color="#FFFFFF" strokeWidth={3} /> : isToday ? <Play size={12} color={colors.primary} fill={colors.primary} /> : null}
                </View>
                <AppText variant="caption" tone={isToday ? 'primary' : 'subtle'}>
                  {label}
                </AppText>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}

/** Small celebration that slides up when today's listen is recorded. */
export function VoiceStreakToast({ bottom }: { bottom: number }) {
  const { colors } = useAppTheme();
  const celebration = useVoiceStreakStore((s) => s.celebration);
  useEffect(() => {
    if (!celebration) return;
    haptic.success();
    const t = setTimeout(() => useVoiceStreakStore.getState().clearCelebration(), 4500);
    return () => clearTimeout(t);
  }, [celebration]);
  if (!celebration) return null;
  const { streak, badge } = celebration;
  return (
    <Animated.View
      key={celebration.at}
      entering={FadeInDown.springify().damping(18)}
      exiting={FadeOutDown.duration(250)}
      style={[styles.toast, { bottom, backgroundColor: colors.text }, shadow(3)]}
      accessibilityLiveRegion="polite"
    >
      <AppText style={styles.toastEmoji}>{badge ? '🏅' : '🎉'}</AppText>
      <AppText variant="body" color={colors.background} style={styles.flex}>
        <AppText variant="bodyMedium" color={colors.background}>
          {badge ? `${badge}-day badge!` : `Day ${streak}!`}
        </AppText>{' '}
        You listened to your own voice today.
      </AppText>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  flex: { flex: 1 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: radii.xxl, padding: spacing.lg },
  heroTitle: { fontSize: 22, lineHeight: 28, marginVertical: 2 },
  heroPlay: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  playNudge: { marginLeft: 3 },
  streakCard: { borderRadius: radii.xl, borderWidth: 1, padding: spacing.md, gap: spacing.md },
  streakTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flame: { fontSize: 30, lineHeight: 38 },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { alignItems: 'center', gap: 4 },
  dot: { width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  toast: { position: 'absolute', left: spacing.lg, right: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radii.xl },
  toastEmoji: { fontSize: 22, lineHeight: 28 },
});
