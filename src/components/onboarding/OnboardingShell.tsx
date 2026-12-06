import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { router, useCanGoBack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft } from 'lucide-react-native';
import { AnimatedGradient } from '@/components/backgrounds/AnimatedGradient';
import { AppText, IconButton } from '@/components/ui';
import { radii, spacing } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';

export const ONBOARDING_STEPS = 4;

export interface OnboardingShellProps {
  step: number;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer: ReactNode;
  showBack?: boolean;
  /** Optional top-right action (e.g. "Skip"). */
  headerRight?: ReactNode;
}

export function OnboardingShell({ step, title, subtitle, children, footer, showBack = true, headerRight }: OnboardingShellProps) {
  const canGoBack = useCanGoBack();
  const insets = useSafeAreaInsets();
  const { colors, scheme } = useAppTheme();
  return (
    <View style={styles.root}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <AnimatedGradient />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.header, { paddingTop: insets.top + spacing.xs }]}>
          <View style={styles.headerSide}>
            {showBack && canGoBack ? (
              <IconButton
                icon={<ChevronLeft size={22} color={colors.text} />}
                onPress={() => router.back()}
                accessibilityLabel="Back"
                variant="glass"
              />
            ) : null}
          </View>
          <View
            style={styles.progress}
            accessibilityRole="progressbar"
            accessibilityLabel={`Step ${step} of ${ONBOARDING_STEPS}`}
            accessibilityValue={{ min: 1, max: ONBOARDING_STEPS, now: step }}
          >
            {Array.from({ length: ONBOARDING_STEPS }, (_, i) => (
              <View
                key={i}
                style={[styles.bar, { backgroundColor: i < step ? colors.primary : colors.border }]}
              />
            ))}
          </View>
          <View style={[styles.headerSide, styles.headerRight]}>{headerRight}</View>
        </View>

        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View entering={FadeInDown.duration(450)} style={styles.titleBlock}>
            <AppText variant="overline" tone="primary">
              Step {step} of {ONBOARDING_STEPS}
            </AppText>
            <AppText variant="title" accessibilityRole="header">
              {title}
            </AppText>
            {subtitle ? (
              <AppText variant="body" tone="muted">
                {subtitle}
              </AppText>
            ) : null}
          </Animated.View>
          <Animated.View entering={FadeInDown.delay(120).duration(450)}>{children}</Animated.View>
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.md) + spacing.xs }]}>{footer}</View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    gap: spacing.md,
  },
  headerSide: { width: 56, minHeight: 44, justifyContent: 'center' },
  headerRight: { alignItems: 'flex-end' },
  progress: { flex: 1, flexDirection: 'row', gap: 6 },
  bar: { flex: 1, height: 4, borderRadius: radii.pill },
  scroll: { paddingHorizontal: spacing.xl, paddingTop: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.xl },
  titleBlock: { gap: spacing.xs },
  footer: { paddingHorizontal: spacing.xl, paddingTop: spacing.sm, gap: spacing.sm },
});
