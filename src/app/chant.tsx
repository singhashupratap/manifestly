import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Crown, Flame, RotateCcw, Trophy, Undo2, X } from 'lucide-react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  ZoomIn,
  interpolateColor,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { AppText, BottomSheet, Button, IconButton, PressableScale, TextField } from '@/components/ui';
import { fontFamilies, radii, spacing } from '@/constants/theme';
import { AFFIRMATIONS, getAffirmation } from '@/data/affirmations';
import { localizedText } from '@/data/i18n';
import { FREE_LIMITS, canUseChantTarget, canUseCustomChantTarget, hasPro } from '@/features/gating';
import { useEntitlement } from '@/hooks/useEntitlement';
import { openPaywall, useGate } from '@/hooks/useGate';
import { toDayKey } from '@/lib/dates';
import { personalize, scriptSafeStyle } from '@/lib/text';
import { maybeAskForReview } from '@/services/review';
import { haptic } from '@/services/haptics';
import { toAffirmation, useAffirmationStore } from '@/store/useAffirmationStore';
import { CHANT_TARGETS, MAX_CHANT_TARGET, chantStreak, useChantStore } from '@/store/useChantStore';
import { useProgressStore } from '@/store/useProgressStore';
import { useUserStore } from '@/store/useUserStore';
import type { Affirmation } from '@/types';

/** Background journey: deep night → violet → rose → sunrise amber → golden-green success. */
/** One calm indigo throughout: it only brightens a little as the round fills (no colour jumps). */
// The app's violet, deepening a little as you get closer to the target.
const STAGE_COLORS = ['#7466EC', '#6C5DE6', '#6454DD', '#5C4BD2', '#5442C6'];
const STAGE_STOPS = [0, 0.25, 0.5, 0.75, 1];

const MILESTONES: { at: number; title: string; body: string }[] = [
  { at: 0.25, title: 'Beautiful start 🌱', body: 'Every repetition plants the seed deeper.' },
  { at: 0.5, title: 'Halfway there 🔥', body: 'Feel it as if it is already true.' },
  { at: 0.75, title: 'Almost there ✨', body: 'Your energy is rising. Keep going.' },
];

const CHEERS = [
  'Your intention is planted. Feel it as already true.',
  'You showed up for yourself today. That is how change happens.',
  'Repetition becomes belief. Belief becomes reality.',
  'Breathe it in. You are becoming it.',
];

const RING = 128;
const STROKE = 10;
const CIRC = 2 * Math.PI * RING;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

function resolveAffirmation(id: string | null | undefined): Affirmation {
  if (id) {
    const own = useAffirmationStore.getState().custom.find((c) => c.id === id);
    if (own) return toAffirmation(own);
    const built = getAffirmation(id);
    if (built) return built;
  }
  return AFFIRMATIONS[0];
}

/** Chant counter: tap for every repetition, reach your target, watch the sky change. */
export default function ChantScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { tier } = useEntitlement();
  const guard = useGate();

  const firstName = useUserStore((s) => s.profile.firstName);
  const language = useUserStore((s) => s.preferences.affirmationLanguage);
  const form = useUserStore((s) => s.preferences.grammarForm);
  const target = useChantStore((s) => s.target);
  const count = useChantStore((s) => s.count);
  const days = useChantStore((s) => s.days);
  const lifetime = useChantStore((s) => s.lifetime);
  const rounds = useChantStore((s) => s.roundsCompleted);

  // Chant the affirmation passed in, or resume the last one.
  const [affirmation] = useState(() => {
    const id = params.id ?? useChantStore.getState().affirmationId;
    const a = resolveAffirmation(id);
    useChantStore.getState().setAffirmation(a.id);
    return a;
  });
  const text = personalize(localizedText(affirmation, language, form), firstName);

  const [celebrating, setCelebrating] = useState(false);
  const [milestone, setMilestone] = useState<(typeof MILESTONES)[number] | null>(null);
  const [customOpen, setCustomOpen] = useState(false);
  const [customValue, setCustomValue] = useState('');
  const [cheer] = useState(() => CHEERS[Math.floor(Math.random() * CHEERS.length)]);
  const milestoneTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const progress = Math.min(1, count / target);
  const anim = useSharedValue(progress);
  const pulse = useSharedValue(1);

  useEffect(() => {
    anim.value = withTiming(progress, { duration: 450 });
  }, [progress, anim]);

  useEffect(() => () => {
    if (milestoneTimer.current) clearTimeout(milestoneTimer.current);
  }, []);

  // Free rounds stop at 10 (e.g. after a trial ends, or the old default of 108).
  const pro = hasPro(tier);
  useEffect(() => {
    if (pro) return;
    const s = useChantStore.getState();
    if (s.target > FREE_LIMITS.maxChantCount) {
      s.setTarget(FREE_LIMITS.maxChantCount);
      if (s.count >= FREE_LIMITS.maxChantCount) setCelebrating(true);
    }
  }, [pro]);

  // A finished round reopens as "complete" until the user picks what is next.
  useEffect(() => {
    if (count >= target && count > 0) setCelebrating(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const bgStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(anim.value, STAGE_STOPS, STAGE_COLORS),
  }));
  const glowStyle = useAnimatedStyle(() => ({
    opacity: 0.25 + anim.value * 0.55,
    transform: [{ scale: 0.8 + anim.value * 0.5 }],
  }));
  const pulseStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  const ringProps = useAnimatedProps(() => ({ strokeDashoffset: CIRC * (1 - anim.value) }));

  const showMilestone = (m: (typeof MILESTONES)[number]) => {
    setMilestone(m);
    if (milestoneTimer.current) clearTimeout(milestoneTimer.current);
    milestoneTimer.current = setTimeout(() => setMilestone(null), 2600);
  };

  const tap = () => {
    if (celebrating) return;
    const before = useChantStore.getState().count;
    const reached = useChantStore.getState().increment();
    const after = before + 1;
    pulse.value = withSequence(withTiming(0.93, { duration: 70 }), withSpring(1, { damping: 8, stiffness: 260 }));
    if (reached) {
      haptic.success();
      setMilestone(null);
      setCelebrating(true);
      const { ritualJustCompleted } = useProgressStore.getState().completeRitualStep('affirmation');
      if (ritualJustCompleted) haptic.success();
      return;
    }
    const crossed = MILESTONES.find((m) => before / target < m.at && after / target >= m.at);
    if (crossed) {
      haptic.medium();
      showMilestone(crossed);
    } else if (after % 10 === 0) {
      haptic.medium();
    } else {
      haptic.light();
    }
  };

  const chooseTarget = (t: number) => {
    if (!guard(canUseChantTarget(tier, t))) return;
    const s = useChantStore.getState();
    s.setTarget(t);
    if (s.count >= t) s.resetRound();
    setCelebrating(false);
    haptic.selection();
  };

  const nextTarget = CHANT_TARGETS.find((t) => t > target) ?? null;

  const again = () => {
    useChantStore.getState().resetRound();
    setCelebrating(false);
  };

  const openCustom = () => {
    if (!guard(canUseCustomChantTarget(tier))) return;
    setCustomValue(String(target));
    setCustomOpen(true);
  };

  const saveCustom = () => {
    const n = parseInt(customValue.replace(/\D/g, ''), 10);
    if (!n || n < 1) return;
    chooseTarget(Math.min(MAX_CHANT_TARGET, n));
    setCustomOpen(false);
  };

  const today = days[toDayKey()] ?? 0;
  const streak = chantStreak(days);
  const ringSize = Math.min(width - spacing.xl * 2, (RING + STROKE) * 2 + 8);
  const isCustomTarget = !(CHANT_TARGETS as readonly number[]).includes(target);
  const beads = count % 10 === 0 && count > 0 ? 10 : count % 10;

  return (
    <Animated.View style={[styles.root, bgStyle, { paddingTop: insets.top + spacing.sm, paddingBottom: insets.bottom + spacing.md }]}>
      <Animated.View pointerEvents="none" style={[styles.glow, { width: width * 1.2, height: width * 1.2, left: -width * 0.1 }, glowStyle]} />

      <View style={styles.topBar}>
        <IconButton icon={<X size={22} color="#FFFFFF" />} variant="glass" onPress={() => router.back()} accessibilityLabel="Close chant counter" />
        <AppText variant="overline" color="rgba(255,255,255,0.75)">
          Chant counter
        </AppText>
        <View style={styles.topRight}>
          <IconButton icon={<Undo2 size={20} color="#FFFFFF" />} variant="glass" onPress={() => useChantStore.getState().undo()} disabled={count === 0 || celebrating} accessibilityLabel="Undo last count" />
          <IconButton icon={<RotateCcw size={20} color="#FFFFFF" />} variant="glass" onPress={again} disabled={count === 0} accessibilityLabel="Reset count" />
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.targets} style={styles.targetScroll}>
        {CHANT_TARGETS.map((t) => (
          <TargetChip
            key={t}
            label={String(t)}
            selected={target === t}
            onPress={() => chooseTarget(t)}
            trailing={canUseChantTarget(tier, t).allowed ? undefined : <Crown size={13} color="#FFD27A" />}
          />
        ))}
        <TargetChip
          label={isCustomTarget ? `${target}` : 'Custom'}
          selected={isCustomTarget}
          onPress={openCustom}
          trailing={hasPro(tier) ? undefined : <Crown size={13} color="#FFD27A" />}
        />
      </ScrollView>

      <AppText variant="affirmationSerif" color="#FFFFFF" align="center" style={[styles.mantra, scriptSafeStyle(text, 22)]} numberOfLines={4}>
        {text}
      </AppText>

      <View style={styles.center}>
        <Pressable
          onPress={tap}
          accessibilityRole="button"
          accessibilityLabel={`Count chant. ${count} of ${target}`}
          accessibilityHint="Tap once each time you say the affirmation"
          style={styles.tapArea}
        >
          <Animated.View style={[{ width: ringSize, height: ringSize }, styles.ringWrap, pulseStyle]}>
            <Svg width={ringSize} height={ringSize} viewBox={`0 0 ${(RING + STROKE) * 2} ${(RING + STROKE) * 2}`} style={StyleSheet.absoluteFill}>
              <Circle cx={RING + STROKE} cy={RING + STROKE} r={RING} stroke="rgba(255,255,255,0.18)" strokeWidth={STROKE} fill="rgba(255,255,255,0.06)" />
              <AnimatedCircle
                cx={RING + STROKE}
                cy={RING + STROKE}
                r={RING}
                stroke="#FFFFFF"
                strokeWidth={STROKE}
                strokeLinecap="round"
                fill="none"
                strokeDasharray={`${CIRC} ${CIRC}`}
                animatedProps={ringProps}
                transform={`rotate(-90 ${RING + STROKE} ${RING + STROKE})`}
              />
            </Svg>
            <AppText style={styles.count} color="#FFFFFF">
              {count}
            </AppText>
            <AppText variant="label" color="rgba(255,255,255,0.75)">
              of {target}
            </AppText>
            <AppText variant="caption" color="rgba(255,255,255,0.6)" style={styles.tapHint}>
              {celebrating ? 'Complete' : count === 0 ? 'Tap to count' : `${Math.max(0, target - count)} to go`}
            </AppText>
          </Animated.View>
        </Pressable>

        <View style={styles.beads} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {Array.from({ length: 10 }, (_, i) => (
            <View key={i} style={[styles.bead, { backgroundColor: i < beads ? '#FFFFFF' : 'rgba(255,255,255,0.22)' }]} />
          ))}
        </View>

        <View style={styles.toastSlot} pointerEvents="none">
          {milestone ? (
            <Animated.View key={milestone.title} entering={FadeInDown.springify().damping(14)} exiting={FadeOut.duration(300)} style={styles.toast}>
              <AppText variant="heading" color="#FFFFFF" align="center">
                {milestone.title}
              </AppText>
              <AppText variant="caption" color="rgba(255,255,255,0.85)" align="center">
                {milestone.body}
              </AppText>
            </Animated.View>
          ) : null}
        </View>
      </View>

      <View style={styles.stats}>
        <Stat label="Today" value={today} />
        <Stat label="Day streak" value={streak} icon={<Flame size={14} color="#FFB36B" />} />
        <Stat label="Targets hit" value={rounds} icon={<Trophy size={14} color="#FFD27A" />} />
        <Stat label="Lifetime" value={lifetime} />
      </View>

      {celebrating ? (
        <Celebration
          target={target}
          cheer={cheer}
          nextTarget={pro ? nextTarget : 108}
          nextLabel={pro ? undefined : 'Chant a full 108 with Pro 👑'}
          onAgain={again}
          onNext={pro ? (nextTarget ? () => chooseTarget(nextTarget) : undefined) : () => openPaywall('chantLimit')}
          onDone={() => {
            router.back();
            maybeAskForReview('chantTarget');
          }}
          width={width}
          progress={anim}
        />
      ) : null}

      <BottomSheet visible={customOpen} onClose={() => setCustomOpen(false)} title="Custom target" subtitle="How many times will you chant?">
        <View style={styles.customBody}>
          <TextField value={customValue} onChangeText={setCustomValue} keyboardType="number-pad" placeholder="e.g. 1008" maxLength={6} autoFocus accessibilityLabel="Custom target" />
          <Button title="Set target" onPress={saveCustom} disabled={!parseInt(customValue, 10)} />
        </View>
      </BottomSheet>
    </Animated.View>
  );
}

function TargetChip({ label, selected, onPress, trailing }: { label: string; selected: boolean; onPress: () => void; trailing?: React.ReactNode }) {
  return (
    <PressableScale
      onPress={onPress}
      hapticStyle="selection"
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`Target ${label}`}
      style={[styles.chip, { backgroundColor: selected ? '#FFFFFF' : 'rgba(255,255,255,0.14)' }]}
    >
      <AppText variant="label" color={selected ? '#2A1F4A' : '#FFFFFF'}>
        {label}
      </AppText>
      {trailing}
    </PressableScale>
  );
}

function Stat({ label, value, icon }: { label: string; value: number; icon?: React.ReactNode }) {
  return (
    <View style={styles.stat}>
      <View style={styles.statValue}>
        {icon}
        <AppText variant="heading" color="#FFFFFF">
          {value.toLocaleString()}
        </AppText>
      </View>
      <AppText variant="caption" color="rgba(255,255,255,0.7)">
        {label}
      </AppText>
    </View>
  );
}

const CONFETTI_COLORS = ['#FFD27A', '#FF8FB1', '#9BE7C4', '#A9B8FF', '#FFFFFF'];

function Celebration({
  target,
  cheer,
  nextTarget,
  nextLabel,
  onAgain,
  onNext,
  onDone,
  width,
}: {
  target: number;
  cheer: string;
  nextTarget: number | null;
  nextLabel?: string;
  onAgain: () => void;
  onNext?: () => void;
  onDone: () => void;
  width: number;
  progress: SharedValue<number>;
}) {
  const pieces = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        angle: (i / 28) * Math.PI * 2 + Math.random() * 0.3,
        distance: width * (0.3 + Math.random() * 0.35),
        size: 6 + Math.random() * 8,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        delay: Math.random() * 150,
      })),
    [width],
  );
  return (
    <Animated.View entering={FadeIn.duration(300)} style={[StyleSheet.absoluteFill, styles.celebration]}>
      <View style={styles.confettiOrigin} pointerEvents="none">
        {pieces.map((p, i) => (
          <ConfettiPiece key={i} {...p} />
        ))}
      </View>
      <Animated.View entering={ZoomIn.springify().damping(12)} style={styles.celebrationCard}>
        <AppText style={styles.celebrationEmoji}>🎉</AppText>
        <AppText variant="title" color="#FFFFFF" align="center">
          {target} chants complete!
        </AppText>
        <AppText variant="body" color="rgba(255,255,255,0.88)" align="center">
          {cheer}
        </AppText>
        <View style={styles.celebrationActions}>
          {onNext && nextTarget ? <Button title={nextLabel ?? `Level up to ${nextTarget}`} variant="gold" onPress={onNext} /> : null}
          <Button title="Chant again" variant="secondary" onPress={onAgain} />
          <PressableScale onPress={onDone} accessibilityRole="button" accessibilityLabel="Done" style={styles.doneButton}>
            <AppText variant="label" color="#FFFFFF">
              Done
            </AppText>
          </PressableScale>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

function ConfettiPiece({ angle, distance, size, color, delay }: { angle: number; distance: number; size: number; color: string; delay: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    const id = setTimeout(() => {
      t.value = withTiming(1, { duration: 1400 });
    }, delay);
    return () => clearTimeout(id);
  }, [t, delay]);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - t.value * 0.9,
    transform: [
      { translateX: Math.cos(angle) * distance * t.value },
      { translateY: Math.sin(angle) * distance * t.value + 120 * t.value * t.value },
      { rotate: `${t.value * 540}deg` },
    ],
  }));
  return <Animated.View style={[{ position: 'absolute', width: size, height: size * 0.6, borderRadius: 2, backgroundColor: color }, style]} />;
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: spacing.lg, overflow: 'hidden' },
  glow: { position: 'absolute', top: '22%', borderRadius: 9999, backgroundColor: 'rgba(255,214,140,0.35)' },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  topRight: { flexDirection: 'row', gap: spacing.xs },
  targetScroll: { flexGrow: 0, marginHorizontal: -spacing.lg, marginTop: spacing.md },
  targets: { gap: spacing.xs, paddingHorizontal: spacing.lg },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radii.pill, minWidth: 52, justifyContent: 'center' },
  mantra: { marginTop: spacing.lg, fontSize: 24, lineHeight: 32 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  tapArea: { alignItems: 'center', justifyContent: 'center' },
  ringWrap: { alignItems: 'center', justifyContent: 'center' },
  count: { fontFamily: fontFamilies.sansSemiBold, fontSize: 72, lineHeight: 84, fontVariant: ['tabular-nums'] },
  tapHint: { marginTop: spacing.xxs },
  beads: { flexDirection: 'row', gap: 8, marginTop: spacing.lg },
  bead: { width: 12, height: 12, borderRadius: 6 },
  toastSlot: { height: 72, justifyContent: 'center', marginTop: spacing.md },
  toast: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: radii.xl, backgroundColor: 'rgba(255,255,255,0.16)', gap: 2 },
  stats: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.md, paddingHorizontal: spacing.sm, borderRadius: radii.xl, backgroundColor: 'rgba(255,255,255,0.1)' },
  stat: { alignItems: 'center', flex: 1, gap: 2 },
  statValue: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  celebration: { backgroundColor: 'rgba(30,22,70,0.55)', alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  confettiOrigin: { position: 'absolute', top: '40%', left: '50%' },
  celebrationCard: { alignSelf: 'stretch', alignItems: 'center', gap: spacing.md, padding: spacing.xl, borderRadius: radii.xxl, backgroundColor: 'rgba(76,58,190,0.97)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
  doneButton: { alignItems: 'center', justifyContent: 'center', height: 46 },
  celebrationEmoji: { fontSize: 56, lineHeight: 68 },
  celebrationActions: { alignSelf: 'stretch', gap: spacing.sm, marginTop: spacing.sm },
  customBody: { gap: spacing.md },
});
