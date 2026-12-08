import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';

/**
 * Runtime configuration from `EXPO_PUBLIC_*` env vars (inlined at build time by Expo).
 * When keys are missing, or the app runs inside Expo Go (which cannot load store billing
 * or native Apple/Google sign-in), every service transparently falls back to local mocks.
 */
const env = {
  demoMode: process.env.EXPO_PUBLIC_DEMO_MODE,
  revenueCatIos: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY,
  revenueCatAndroid: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY,
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  meditationAudioBaseUrl: process.env.EXPO_PUBLIC_MEDITATION_AUDIO_BASE_URL,
  privacyUrl: process.env.EXPO_PUBLIC_PRIVACY_URL,
  termsUrl: process.env.EXPO_PUBLIC_TERMS_URL,
  supportEmail: process.env.EXPO_PUBLIC_SUPPORT_EMAIL,
  appStoreId: process.env.EXPO_PUBLIC_APP_STORE_ID,
  appleSignInAndroid: process.env.EXPO_PUBLIC_APPLE_SIGN_IN_ANDROID,
};

const clean = (v: string | undefined) => (v && v.trim().length > 0 ? v.trim() : null);

export const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

const revenueCatKey = Platform.select({
  ios: clean(env.revenueCatIos),
  android: clean(env.revenueCatAndroid),
  default: null,
});

const forceDemo = clean(env.demoMode)?.toLowerCase() === 'true';
/** Built with the `production` EAS profile (EXPO_PUBLIC_DEMO_MODE=false), i.e. a store build. */
const storeBuild = clean(env.demoMode)?.toLowerCase() === 'false' && !__DEV__;

export const config = {
  appName: 'Manifestly',
  tagline: 'See it. Say it. Feel it.',
  revenueCatApiKey: revenueCatKey,
  supabaseUrl: clean(env.supabaseUrl),
  supabaseAnonKey: clean(env.supabaseAnonKey),
  meditationAudioBaseUrl: clean(env.meditationAudioBaseUrl),
  privacyUrl: clean(env.privacyUrl) ?? 'https://singhashupratap.github.io/manifestly-legal/privacy/',
  termsUrl: clean(env.termsUrl) ?? 'https://singhashupratap.github.io/manifestly-legal/terms/',
  supportEmail: clean(env.supportEmail) ?? 'care.manifestly@gmail.com',
  /** Numeric App Store id (from App Store Connect), for the "Rate <app name>" link. */
  appStoreId: clean(env.appStoreId),
  /**
   * Show "Sign in with Apple" on Android. Off by default: it uses Apple's web flow, which
   * needs an Apple Developer account (Services ID + key configured in Supabase).
   */
  appleSignInOnAndroid: clean(env.appleSignInAndroid)?.toLowerCase() === 'true',
  /**
   * A store (production) build. It never sells through the demo store or shows developer
   * tools, even if a key is missing; purchases then fail politely instead of unlocking Pro for free.
   */
  storeBuild,
  /** Purchases use the mock service (instant, local) instead of RevenueCat. */
  useMockPurchases: forceDemo || isExpoGo || revenueCatKey === null || Platform.OS === 'web',
  /** Auth uses the mock service (local account, OTP `123456`) instead of Supabase. */
  useMockAuth: forceDemo || clean(env.supabaseUrl) === null || clean(env.supabaseAnonKey) === null,
  /** Deep-link scheme from app.json, used for OAuth redirects. */
  scheme: 'manifest',
} as const;

export const MOCK_OTP_CODE = '123456';
