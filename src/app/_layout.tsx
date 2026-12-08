import { useEffect, useMemo } from 'react';
import { StyleSheet } from 'react-native';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { ErrorScreen } from '@/components/ErrorScreen';
import { fontAssets } from '@/constants/theme';
import { useAppBootstrap } from '@/features/bootstrap';
import { useAppTheme } from '@/hooks/useAppTheme';
import { configureNotifications } from '@/services/notifications';
import { useStoresHydrated } from '@/store';

configureNotifications();
SplashScreen.preventAutoHideAsync().catch(() => undefined);
SplashScreen.setOptions({ duration: 400, fade: true });

/** Friendly recovery screen for any crash below the root (instead of a blank app). */
export const ErrorBoundary = ErrorScreen;

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const hydrated = useStoresHydrated();
  const ready = (fontsLoaded || fontError !== null) && hydrated;
  const { scheme, colors } = useAppTheme();

  useAppBootstrap(ready);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);

  const navTheme = useMemo(() => {
    const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.primary,
        background: colors.backgroundSolid,
        card: colors.surface,
        text: colors.text,
        border: colors.border,
      },
    };
  }, [scheme, colors]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={styles.root}>
      <ThemeProvider value={navTheme}>
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.backgroundSolid },
            animation: 'slide_from_right',
            animationDuration: 320,
          }}
        >
          <Stack.Screen name="index" options={{ animation: 'none' }} />
          <Stack.Screen name="(onboarding)" options={{ animation: 'fade' }} />
          <Stack.Screen name="(auth)" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
          <Stack.Screen name="paywall/trial" options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="paywall/index" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="theme-studio" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="player/[id]" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="mind-movie" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
          <Stack.Screen name="chant" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="auth/callback" options={{ animation: 'none' }} />
        </Stack>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
