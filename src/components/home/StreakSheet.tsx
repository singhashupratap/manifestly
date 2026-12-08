import { StyleSheet, View } from 'react-native';
import { Check, Flame, ShieldCheck } from 'lucide-react-native';
import { useShallow } from 'zustand/react/shallow';
import { AppText, BottomSheet, Button } from '@/components/ui';
import { radii, spacing } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';
import { daysBetween, fromDayKey, toDayKey } from '@/lib/dates';
import { REST_DAY_EVERY, STREAK_MILESTONES, lastNDays, restDayAvailable, selectDisplayStreak, useProgressStore } from '@/store/useProgressStore';

const MILESTONE_COPY: Record<number, string> = {
  3: 'Three days in a row. The habit is taking root.',
  7: 'A full week! Your mind is learning a new story.',
  14: 'Two weeks of showing up for yourself. Beautiful.',
  21: '21 days: the classic habit mark. This is who you are now.',
  30: 'A whole month of manifesting. Look how far you have come.',
  50: '50 days. Your consistency is magnetic.',
  100: '100 days! Few people ever get here. You did.',
  200: '200 days of belief in yourself.',
  365: 'One full year. Extraordinary.',
};

/**
 * Streak details (tap the flame on Home), and the one-time celebration when a milestone is
 * reached or a rest day saved the streak.
 */
export function StreakSheet({ visible, mode, onClose }: { visible: boolean; mode: 'details' | 'milestone' | 'restDay'; onClose: () => void }) {
  const { colors } = useAppTheme();
  const streak = useProgressStore(selectDisplayStreak);
  const { longest, history, raw } = useProgressStore(useShallow((s) => ({ longest: s.streak.longest, history: s.history, raw: s.streak })));
  const week = lastNDays(history, 7);
  const today = toDayKey();
  const restReady = restDayAvailable(raw, today);
  const nextRestIn = raw.lastRestDay ? Math.max(0, REST_DAY_EVERY + 1 - daysBetween(raw.lastRestDay, today)) : 0;
  const nextMilestone = STREAK_MILESTONES.find((m) => m > streak);

  const title =
    mode === 'milestone' ? `${streak}-day streak!` : mode === 'restDay' ? 'Your streak is safe' : streak > 0 ? `${streak}-day streak` : 'Start your streak';
  const message =
    mode === 'milestone'
      ? MILESTONE_COPY[streak] ?? 'Keep going. Every day counts.'
      : mode === 'restDay'
        ? 'You missed a day, so we used your weekly rest day. Life happens. Your streak carries on.'
        : streak > 0
          ? 'Complete any ritual step each day to keep it growing.'
          : 'Read an affirmation, listen, or write one gratitude line today to begin.';

  return (
    <BottomSheet visible={visible} onClose={onClose} title={title}>
      <View style={styles.body}>
        <View style={styles.hero}>
          <View style={[styles.flame, { backgroundColor: '#FFE9D6' }]}>
            {mode === 'restDay' ? <ShieldCheck size={36} color="#F07A2B" /> : <Flame size={36} color="#F07A2B" fill="#F9A13A" />}
          </View>
          <AppText variant="body" tone="muted" align="center">
            {message}
          </AppText>
        </View>

        <View style={styles.week} accessibilityLabel="Your last 7 days">
          {week.map(({ day, steps }) => {
            const done = steps > 0;
            const rested = raw.lastRestDay === day;
            const isToday = day === today;
            return (
              <View key={day} style={styles.dayCol}>
                <View
                  style={[
                    styles.dot,
                    {
                      backgroundColor: done ? '#F9A13A' : rested ? colors.primarySoft : colors.backgroundAlt,
                      borderColor: isToday ? colors.primary : 'transparent',
                    },
                  ]}
                >
                  {done ? <Check size={14} color="#FFFFFF" strokeWidth={3} /> : rested ? <ShieldCheck size={13} color={colors.primary} /> : null}
                </View>
                <AppText variant="caption" tone={isToday ? 'primary' : 'subtle'}>
                  {fromDayKey(day).toLocaleDateString(undefined, { weekday: 'narrow' })}
                </AppText>
              </View>
            );
          })}
        </View>

        <View style={[styles.facts, { backgroundColor: colors.backgroundAlt }]}>
          <Fact label="Longest" value={dayCount(Math.max(longest, streak))} />
          <Fact label="Next milestone" value={nextMilestone ? dayCount(nextMilestone) : '—'} />
          <Fact label="Rest day" value={restReady ? 'Ready' : `In ${nextRestIn} day${nextRestIn === 1 ? '' : 's'}`} />
        </View>
        <AppText variant="caption" tone="muted" align="center">
          Busy day? One rest day a week keeps your streak safe automatically.
        </AppText>

        <Button title={mode === 'details' ? 'Got it' : 'Keep going'} onPress={onClose} />
      </View>
    </BottomSheet>
  );
}

const dayCount = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <AppText variant="label">{value}</AppText>
      <AppText variant="caption" tone="muted">
        {label}
      </AppText>
    </View>
  );
}


const styles = StyleSheet.create({
  body: { gap: spacing.lg },
  hero: { alignItems: 'center', gap: spacing.md },
  flame: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  dayCol: { alignItems: 'center', gap: 6 },
  dot: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  facts: { flexDirection: 'row', borderRadius: radii.lg, paddingVertical: spacing.md },
  fact: { flex: 1, alignItems: 'center', gap: 2 },
});
