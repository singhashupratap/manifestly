import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useAppTheme } from '@/hooks/useAppTheme';
import { GlowOrb } from './GlowOrb';

/**
 * Calming hero background for Welcome / Onboarding / Paywall: a base gradient that slowly
 * cross-fades into a second palette, with three glowing orbs drifting on long loops.
 */
export function AnimatedGradient() {
  const { scheme, colors } = useAppTheme();
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const t = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) return;
    t.value = withRepeat(withTiming(1, { duration: 9000, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [reduceMotion, t]);

  const overlayStyle = useAnimatedStyle(() => ({ opacity: t.value }));
  const orbA = useAnimatedStyle(() => ({
    transform: [{ translateX: -40 + t.value * 80 }, { translateY: t.value * 50 }, { scale: 1 + t.value * 0.15 }],
  }));
  const orbB = useAnimatedStyle(() => ({
    transform: [{ translateX: 30 - t.value * 70 }, { translateY: -t.value * 60 }, { scale: 1.1 - t.value * 0.15 }],
  }));
  const orbC = useAnimatedStyle(() => ({
    transform: [{ translateX: t.value * 40 }, { translateY: 20 - t.value * 40 }],
  }));

  const dark = scheme === 'dark';
  const alt: readonly [string, string, ...string[]] = dark
    ? ['#211542', '#121B3E', '#1B1230']
    : ['#EDE5FF', '#FCE7EF', '#E2F0FB'];
  const orbSize = Math.max(width, height) * 0.75;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient colors={colors.heroGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <Animated.View style={[StyleSheet.absoluteFill, overlayStyle]}>
        <LinearGradient colors={alt} start={{ x: 1, y: 0 }} end={{ x: 0, y: 1 }} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <Animated.View style={[styles.orb, { top: -orbSize * 0.35, left: -orbSize * 0.3 }, orbA]}>
        <GlowOrb size={orbSize} color={dark ? '#6B4FD8' : '#C9B8FF'} opacity={dark ? 0.55 : 0.75} />
      </Animated.View>
      <Animated.View style={[styles.orb, { bottom: -orbSize * 0.3, right: -orbSize * 0.35 }, orbB]}>
        <GlowOrb size={orbSize} color={dark ? '#1F6F8B' : '#FFC9DA'} opacity={dark ? 0.45 : 0.7} />
      </Animated.View>
      <Animated.View style={[styles.orb, { top: height * 0.35, left: width * 0.2 }, orbC]}>
        <GlowOrb size={orbSize * 0.55} color={dark ? '#C9A24E' : '#FFE1A8'} opacity={dark ? 0.22 : 0.5} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  orb: { position: 'absolute' },
});
