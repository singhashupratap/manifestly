import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AnimatedGradient } from '@/components/backgrounds/AnimatedGradient';
import { Logo } from '@/components/brand/Logo';
import { AppText, Button, PressableScale } from '@/components/ui';
import { HIT_SLOP, spacing } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';
import { config } from '@/lib/config';

const PILLARS = [
  { word: 'See it.', hint: 'Vision boards & Mind Movies' },
  { word: 'Say it.', hint: 'Affirmations in your own voice' },
  { word: 'Feel it.', hint: 'Meditations & daily ritual' },
];

/** Screen 1 — Splash & Welcome. */
export default function Welcome() {
  const insets = useSafeAreaInsets();
  const { scheme } = useAppTheme();
  const reduceMotion = useReducedMotion();
  const breathe = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) return;
    breathe.value = withRepeat(withTiming(1, { duration: 4000, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [breathe, reduceMotion]);

  const logoStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + breathe.value * 0.06 }],
    opacity: 0.85 + breathe.value * 0.15,
  }));

  return (
    <View style={styles.root}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <AnimatedGradient />
      <View style={[styles.content, { paddingTop: insets.top + spacing.xxxl, paddingBottom: insets.bottom + spacing.lg }]}>
        <View style={styles.hero}>
          <Animated.View entering={FadeIn.duration(900)} style={logoStyle}>
            <Logo size={96} />
          </Animated.View>
          <Animated.View entering={FadeInDown.delay(250).duration(700)} style={styles.titleBlock}>
            <AppText variant="display" align="center" accessibilityRole="header">
              {config.appName}
            </AppText>
            <AppText variant="title" tone="muted" align="center" style={styles.tagline}>
              {config.tagline}
            </AppText>
          </Animated.View>

          <View style={styles.pillars}>
            {PILLARS.map((p, i) => (
              <Animated.View key={p.word} entering={FadeInDown.delay(550 + i * 160).duration(600)} style={styles.pillar}>
                <AppText variant="heading" tone="primary">
                  {p.word}
                </AppText>
                <AppText variant="caption" tone="muted">
                  {p.hint}
                </AppText>
              </Animated.View>
            ))}
          </View>
        </View>

        <Animated.View entering={FadeInDown.delay(1100).duration(600)} style={styles.actions}>
          <Button title="Begin Your Journey" onPress={() => router.push('/name')} testID="begin-journey" />
          <PressableScale
            onPress={() => router.push({ pathname: '/sign-in', params: { mode: 'login' } })}
            hitSlop={HIT_SLOP}
            hapticStyle="selection"
            accessibilityRole="link"
            style={styles.secondary}
          >
            <AppText variant="label" tone="muted" align="center">
              I already have an account
            </AppText>
          </PressableScale>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flex: 1, paddingHorizontal: spacing.xl, justifyContent: 'space-between' },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.xl },
  titleBlock: { alignItems: 'center', gap: spacing.xs },
  tagline: { fontFamily: 'PlayfairDisplay_400Regular_Italic' },
  pillars: { gap: spacing.md, alignItems: 'center', marginTop: spacing.md },
  pillar: { alignItems: 'center', gap: 2 },
  actions: { gap: spacing.md },
  secondary: { paddingVertical: spacing.sm },
});
