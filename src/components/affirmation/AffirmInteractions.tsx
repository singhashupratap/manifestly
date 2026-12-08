import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Heart, Sparkles } from 'lucide-react-native';
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { AppText } from '@/components/ui';
import { haptic } from '@/services/haptics';
import { selectAffirmedToday, useAffirmStore } from '@/store/useAffirmStore';
import type { BackgroundTheme } from '@/types';

const HOLD_MS = 2200;
const SIZE = 52;
const STROKE = 3;
const R = (SIZE - STROKE) / 2;
const CIRC = 2 * Math.PI * R;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * "Hold to feel it": press and hold while you say the affirmation. A ring fills, the text gently
 * grows (via `holding`), and on completion it counts as affirmed today.
 */
export function HoldToAffirm({ theme, holding }: { theme: BackgroundTheme; holding: { value: number } }) {
  const progress = useSharedValue(0);
  const burst = useSharedValue(0);
  const affirmedToday = useAffirmStore(selectAffirmedToday);
  const [justDone, setJustDone] = useState(false);
  const ticks = useRef<ReturnType<typeof setInterval> | null>(null);
  const doneTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopTicks = () => {
    if (ticks.current) clearInterval(ticks.current);
    ticks.current = null;
  };
  useEffect(
    () => () => {
      stopTicks();
      if (doneTimer.current) clearTimeout(doneTimer.current);
    },
    [],
  );

  const complete = () => {
    stopTicks();
    haptic.success();
    useAffirmStore.getState().affirm();
    setJustDone(true);
    if (doneTimer.current) clearTimeout(doneTimer.current);
    doneTimer.current = setTimeout(() => setJustDone(false), 2600);
  };

  const onPressIn = () => {
    haptic.soft();
    stopTicks();
    ticks.current = setInterval(() => haptic.light(), 550);
    holding.value = withTiming(1, { duration: 600, easing: Easing.out(Easing.cubic) });
    progress.value = withTiming(1, { duration: HOLD_MS * (1 - progress.value), easing: Easing.linear }, (finished) => {
      if (!finished) return;
      burst.value = 0;
      burst.value = withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) });
      holding.value = withTiming(0, { duration: 500 });
      progress.value = withDelay(500, withTiming(0, { duration: 400 }));
      scheduleOnRN(complete);
    });
  };
  const onPressOut = () => {
    stopTicks();
    if (progress.value < 1) {
      cancelAnimation(progress);
      progress.value = withTiming(0, { duration: 300 });
      holding.value = withTiming(0, { duration: 300 });
    }
  };

  const ringProps = useAnimatedProps(() => ({ strokeDashoffset: CIRC * (1 - progress.value) }));
  const buttonStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + progress.value * 0.08 }] }));
  const burstStyle = useAnimatedStyle(() => ({
    opacity: interpolate(burst.value, [0, 0.2, 1], [0, 0.7, 0]),
    transform: [{ scale: 0.8 + burst.value * 1.4 }],
  }));

  const soft = theme.isLight ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,0.16)';
  const label = justDone ? `Affirmed ✓ · ${affirmedToday} today` : affirmedToday > 0 ? `Hold to feel it · ${affirmedToday} today` : 'Hold to feel it';

  return (
    <View style={styles.holdWrap}>
      <Pressable
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        accessibilityRole="button"
        accessibilityLabel="Hold to affirm"
        accessibilityHint="Press and hold while you say the affirmation to yourself"
        onAccessibilityAction={complete}
        accessibilityActions={[{ name: 'activate' }]}
      >
        <Animated.View style={[styles.burst, { borderColor: theme.textColor }, burstStyle]} pointerEvents="none" />
        <Animated.View style={[styles.holdBtn, { backgroundColor: soft }, buttonStyle]}>
          <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
            <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={theme.mutedTextColor} strokeOpacity={0.25} strokeWidth={STROKE} fill="none" />
            <AnimatedCircle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={R}
              stroke={theme.textColor}
              strokeWidth={STROKE}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={`${CIRC} ${CIRC}`}
              animatedProps={ringProps}
              transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
            />
          </Svg>
          <Sparkles size={20} color={theme.textColor} />
        </Animated.View>
      </Pressable>
      <AppText variant="caption" color={theme.mutedTextColor} accessibilityLiveRegion="polite">
        {label}
      </AppText>
    </View>
  );
}

/** Big heart that pops in the middle of the card after a double tap. */
export function HeartBurst({ trigger }: { trigger: number }) {
  const v = useSharedValue(0);
  useEffect(() => {
    if (!trigger) return;
    // Fixed timings (pop 220 ms, hold 280 ms, fade 260 ms): a spring here took seconds to settle
    // before the fade could start, so the heart lingered on screen.
    v.value = 0;
    v.value = withSequence(
      withTiming(1, { duration: 220, easing: Easing.out(Easing.back(2)) }),
      withDelay(280, withTiming(2, { duration: 260, easing: Easing.in(Easing.quad) })),
    );
  }, [trigger, v]);
  const style = useAnimatedStyle(() => ({
    opacity: v.value <= 1 ? Math.min(1, v.value * 1.5) : Math.max(0, 2 - v.value),
    transform: [{ scale: v.value <= 1 ? 0.4 + v.value * 0.8 : 1.2 + (v.value - 1) * 0.3 }],
  }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.center, style]} pointerEvents="none">
      <Heart size={96} color="#F2557A" fill="#F2557A" />
    </Animated.View>
  );
}

/** Fades and lifts its content in each time the page becomes the visible one. */
export function RevealOnFocus({ focused, holding, children }: { focused: boolean; holding: { value: number }; children: React.ReactNode }) {
  const reduceMotion = useReducedMotion();
  const v = useSharedValue(focused ? 1 : 0);
  useEffect(() => {
    if (focused) v.value = reduceMotion ? 1 : withTiming(1, { duration: 650, easing: Easing.out(Easing.cubic) });
    else v.value = 0;
  }, [focused, reduceMotion, v]);
  const style = useAnimatedStyle(() => ({
    opacity: 0.15 + v.value * 0.85,
    transform: [{ translateY: (1 - v.value) * 14 }, { scale: 0.97 + v.value * 0.03 + holding.value * 0.04 }],
  }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  holdWrap: { alignItems: 'center', gap: 6, marginTop: 22 },
  holdBtn: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, alignItems: 'center', justifyContent: 'center' },
  burst: { position: 'absolute', width: SIZE, height: SIZE, borderRadius: SIZE / 2, borderWidth: 2 },
  center: { alignItems: 'center', justifyContent: 'center' },
});
