import { useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type TextInputInstance } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import { router, useCanGoBack, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ChevronLeft, Mail } from 'lucide-react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AnimatedGradient } from '@/components/backgrounds/AnimatedGradient';
import { Logo } from '@/components/brand/Logo';
import { AppleIcon, GoogleIcon } from '@/components/brand/ProviderIcons';
import { AppText, Button, GlassCard, IconButton, PressableScale, TextField } from '@/components/ui';
import { HIT_SLOP, radii, spacing } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';
import { MOCK_OTP_CODE, config } from '@/lib/config';
import { auth, isValidEmail, type AuthResult } from '@/services/auth';
import { haptic } from '@/services/haptics';
import { openPrivacyPolicy, openTerms } from '@/services/links';
import { useSubscriptionStore } from '@/store/useSubscriptionStore';
import { useUserStore } from '@/store/useUserStore';
import type { AuthUser } from '@/types';
import { track } from '@/services/analytics';
import { afterSignIn } from '@/services/cloudBackup';

type Busy = 'apple' | 'google' | 'email' | 'verify' | null;
type EmailPhase = 'closed' | 'email' | 'code';
const RESEND_SECONDS = 30;

/** Screen 3 — Sign up / Log in (Apple, Google, Email OTP, Guest). */
export default function SignIn() {
  const { mode } = useLocalSearchParams<{ mode?: 'signup' | 'login' }>();
  const canGoBack = useCanGoBack();
  const isLogin = mode === 'login';
  const insets = useSafeAreaInsets();
  const { colors, scheme } = useAppTheme();

  const [busy, setBusy] = useState<Busy>(null);
  const [appleAvailable, setAppleAvailable] = useState(false);
  const [phase, setPhase] = useState<EmailPhase>('closed');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);
  const codeRef = useRef<TextInputInstance>(null);

  useEffect(() => {
    auth.isAppleAvailable().then(setAppleAvailable).catch(() => setAppleAvailable(false));
  }, []);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const finish = async (user: AuthUser | null) => {
    const store = useUserStore.getState();
    if (user) {
      store.setAuthenticated(user);
      if (!user.id.startsWith('demo-')) await useSubscriptionStore.getState().identify(user.id);
      track('sign_in', { provider: user.provider });
    } else {
      store.continueAsGuest();
    }
    if (!store.onboarding.completed) track('onboarding_complete', { account: user ? 'signed_in' : 'guest' });
    store.completeOnboarding();
    haptic.success();
    const { onboarding } = useUserStore.getState();
    if (router.canDismiss()) router.dismissAll();
    router.replace(onboarding.trialOfferSeen ? '/home' : '/paywall/trial');
    if (user && !user.id.startsWith('demo-')) void afterSignIn(user.id);
  };

  const handle = async (kind: Busy, run: () => Promise<AuthResult>) => {
    setBusy(kind);
    setError(null);
    try {
      const result = await run();
      if (result.status === 'success') await finish(result.user);
      else if (result.status === 'error') {
        haptic.error();
        if (kind === 'verify') setError(result.message);
        else Alert.alert('Sign-in failed', result.message);
      }
    } finally {
      setBusy(null);
    }
  };

  const sendCode = async () => {
    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    setBusy('email');
    setError(null);
    const res = await auth.sendEmailOtp(email);
    setBusy(null);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setPhase('code');
    setResendIn(RESEND_SECONDS);
    setTimeout(() => codeRef.current?.focus(), 250);
  };

  const verify = (value: string) => handle('verify', () => auth.verifyEmailOtp(email, value));

  const onCodeChange = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, 6);
    setCode(digits);
    if (digits.length === 6) verify(digits);
  };

  const disabled = busy !== null;

  return (
    <View style={styles.root}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <AnimatedGradient />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.header, { paddingTop: insets.top + spacing.xs }]}>
          {canGoBack ? (
            <IconButton
              icon={<ChevronLeft size={22} color={colors.text} />}
              onPress={() => (phase === 'code' ? setPhase('email') : router.back())}
              accessibilityLabel="Back"
              variant="glass"
            />
          ) : null}
        </View>

        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + spacing.xl }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View entering={FadeInDown.duration(500)} style={styles.hero}>
            <Logo size={64} />
            <AppText variant="title" align="center" accessibilityRole="header">
              {isLogin ? 'Welcome back' : 'Save your ritual'}
            </AppText>
            <AppText variant="body" tone="muted" align="center">
              {isLogin
                ? 'Sign in to continue your manifestation journey.'
                : 'Create a free account to keep your streak, recordings and vision board safe.'}
            </AppText>
          </Animated.View>

          {phase === 'closed' ? (
            <Animated.View entering={FadeIn.duration(300)} style={styles.providers}>
              {appleAvailable ? (
                Platform.OS === 'ios' ? (
                  <View style={disabled ? styles.dim : null} pointerEvents={disabled ? 'none' : 'auto'}>
                    <AppleAuthentication.AppleAuthenticationButton
                      buttonType={
                        isLogin
                          ? AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN
                          : AppleAuthentication.AppleAuthenticationButtonType.CONTINUE
                      }
                      buttonStyle={
                        scheme === 'dark'
                          ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
                          : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
                      }
                      cornerRadius={radii.pill}
                      style={styles.appleButton}
                      onPress={() => handle('apple', () => auth.signInWithApple())}
                    />
                  </View>
                ) : (
                  <ProviderButton
                    label="Continue with Apple"
                    icon={<AppleIcon color={scheme === 'dark' ? '#000000' : '#FFFFFF'} />}
                    dark
                    loading={busy === 'apple'}
                    disabled={disabled}
                    onPress={() => handle('apple', () => auth.signInWithApple())}
                  />
                )
              ) : null}
              <ProviderButton
                label="Continue with Google"
                icon={<GoogleIcon />}
                loading={busy === 'google'}
                disabled={disabled}
                onPress={() => handle('google', () => auth.signInWithGoogle())}
              />
              <ProviderButton
                label="Continue with Email"
                icon={<Mail size={20} color={colors.text} />}
                disabled={disabled}
                onPress={() => {
                  setPhase('email');
                  setError(null);
                }}
              />
            </Animated.View>
          ) : (
            <Animated.View entering={FadeIn.duration(300)}>
              <GlassCard style={styles.emailCard}>
                {phase === 'email' ? (
                  <View style={styles.gap}>
                    <TextField
                      label="Email"
                      value={email}
                      onChangeText={(t) => {
                        setEmail(t);
                        setError(null);
                      }}
                      placeholder="you@example.com"
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoComplete="email"
                      textContentType="emailAddress"
                      autoFocus
                      returnKeyType="send"
                      onSubmitEditing={sendCode}
                      error={error}
                    />
                    <Button title="Send login code" onPress={sendCode} loading={busy === 'email'} disabled={!email.trim()} />
                    <Button title="Use another method" variant="ghost" size="md" onPress={() => setPhase('closed')} />
                  </View>
                ) : (
                  <View style={styles.gap}>
                    <AppText variant="body" tone="muted">
                      Enter the 6-digit code we sent to <AppText variant="bodyMedium">{email.trim()}</AppText>
                    </AppText>
                    <TextField
                      ref={codeRef}
                      value={code}
                      onChangeText={onCodeChange}
                      placeholder="••••••"
                      keyboardType="number-pad"
                      textContentType="oneTimeCode"
                      autoComplete="one-time-code"
                      maxLength={6}
                      large
                      style={styles.codeInput}
                      error={error}
                      accessibilityLabel="Six digit code"
                    />
                    {auth.mode === 'mock' && !config.storeBuild ? (
                      <AppText variant="caption" tone="primary" align="center">
                        Demo Mode · use code {MOCK_OTP_CODE}
                      </AppText>
                    ) : null}
                    <Button title="Verify" onPress={() => verify(code)} loading={busy === 'verify'} disabled={code.length !== 6} />
                    <PressableScale
                      onPress={sendCode}
                      disabled={resendIn > 0 || disabled}
                      hitSlop={HIT_SLOP}
                      hapticStyle="selection"
                      style={styles.center}
                    >
                      <AppText variant="label" tone="muted">
                        {resendIn > 0 ? `Resend code in ${resendIn}s` : 'Resend code'}
                      </AppText>
                    </PressableScale>
                  </View>
                )}
              </GlassCard>
            </Animated.View>
          )}

          <View style={styles.bottom}>
            <PressableScale
              onPress={() => finish(null)}
              disabled={disabled}
              hitSlop={HIT_SLOP}
              hapticStyle="selection"
              accessibilityRole="button"
              style={styles.center}
            >
              <AppText variant="label" tone="muted">
                Continue as Guest
              </AppText>
            </PressableScale>
            <AppText variant="caption" tone="subtle" align="center">
              By continuing you agree to our{' '}
              <AppText variant="caption" tone="muted" style={styles.link} onPress={openTerms} accessibilityRole="link">
                Terms
              </AppText>{' '}
              and{' '}
              <AppText variant="caption" tone="muted" style={styles.link} onPress={openPrivacyPolicy} accessibilityRole="link">
                Privacy Policy
              </AppText>
              .
            </AppText>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function ProviderButton({
  label,
  icon,
  onPress,
  loading = false,
  disabled = false,
  dark = false,
}: {
  label: string;
  icon: React.ReactNode;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  dark?: boolean;
}) {
  const { colors, scheme } = useAppTheme();
  const invert = dark && scheme !== 'dark';
  const bg = dark ? (invert ? '#000000' : '#FFFFFF') : colors.surface;
  const fg = dark ? (invert ? '#FFFFFF' : '#000000') : colors.text;
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={label}
      accessibilityState={{ busy: loading, disabled }}
      style={[styles.provider, { backgroundColor: bg, borderColor: dark ? bg : colors.border }]}
    >
      {loading ? (
        <AppText variant="label" color={fg}>
          Connecting…
        </AppText>
      ) : (
        <>
          <View style={styles.providerIcon}>{icon}</View>
          <AppText variant="label" color={fg} style={styles.providerLabel}>
            {label}
          </AppText>
        </>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  header: { paddingHorizontal: spacing.lg, minHeight: 52, justifyContent: 'center' },
  scroll: { flexGrow: 1, paddingHorizontal: spacing.xl, gap: spacing.xxl, justifyContent: 'center' },
  hero: { alignItems: 'center', gap: spacing.sm },
  providers: { gap: spacing.sm },
  appleButton: { height: 56, width: '100%' },
  dim: { opacity: 0.5 },
  provider: {
    height: 56,
    borderRadius: radii.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  providerIcon: { width: 22, alignItems: 'center' },
  providerLabel: { fontSize: 16 },
  emailCard: {},
  gap: { gap: spacing.md },
  codeInput: { textAlign: 'center', letterSpacing: 10 },
  center: { alignItems: 'center', paddingVertical: spacing.xs },
  bottom: { gap: spacing.md },
  link: { textDecorationLine: 'underline' },
});
