import { useEffect, useMemo } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

const COLORS = ['#7C6CF2', '#B59CF6', '#F2557A', '#F7C948', '#3FA77A', '#5BC0EB'];
const COUNT = 36;
const DURATION = 2600;

/** A short, light confetti shower over the whole screen. Re-runs whenever `trigger` changes (0 = off). */
export function Confetti({ trigger }: { trigger: number }) {
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const pieces = useMemo(
    () =>
      Array.from({ length: COUNT }, (_, i) => ({
        x: Math.random() * width,
        drift: (Math.random() - 0.5) * 120,
        delay: Math.random() * 350,
        spin: (Math.random() < 0.5 ? -1 : 1) * (360 + Math.random() * 540),
        size: 6 + Math.random() * 6,
        color: COLORS[i % COLORS.length],
        round: Math.random() < 0.35,
      })),
    // New pieces for every burst.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [trigger, width],
  );
  if (!trigger || reduceMotion) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {pieces.map((p, i) => (
        <Piece key={`${trigger}-${i}`} {...p} fall={height + 40} />
      ))}
    </View>
  );
}

function Piece({ x, drift, delay, spin, size, color, round, fall }: { x: number; drift: number; delay: number; spin: number; size: number; color: string; round: boolean; fall: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(delay, withTiming(1, { duration: DURATION, easing: Easing.in(Easing.quad) }));
  }, [delay, t]);
  const style = useAnimatedStyle(() => ({
    opacity: t.value < 0.85 ? 1 : (1 - t.value) / 0.15,
    transform: [{ translateX: x + drift * t.value }, { translateY: -30 + fall * t.value }, { rotate: `${spin * t.value}deg` }],
  }));
  return <Animated.View style={[styles.piece, { width: size, height: round ? size : size * 0.45, borderRadius: round ? size / 2 : 1, backgroundColor: color }, style]} />;
}

const styles = StyleSheet.create({ piece: { position: 'absolute', left: 0, top: 0 } });
