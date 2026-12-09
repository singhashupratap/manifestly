import { Platform } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import type { User } from '@supabase/supabase-js';
import { MOCK_OTP_CODE, config } from '@/lib/config';
import { createId } from '@/lib/id';
import type { AuthProvider, AuthUser } from '@/types';
import { supabase } from './supabase';

WebBrowser.maybeCompleteAuthSession();

export type AuthResult =
  | { status: 'success'; user: AuthUser }
  | { status: 'cancelled' }
  | { status: 'error'; message: string };

export interface AuthService {
  readonly mode: 'supabase' | 'mock';
  /** Restores a persisted session on launch. */
  getCurrentUser(): Promise<AuthUser | null>;
  isAppleAvailable(): Promise<boolean>;
  /** Whether "Continue with Google" should be offered. */
  isGoogleAvailable(): boolean;
  signInWithApple(): Promise<AuthResult>;
  signInWithGoogle(): Promise<AuthResult>;
  sendEmailOtp(email: string): Promise<{ ok: true } | { ok: false; message: string }>;
  verifyEmailOtp(email: string, code: string): Promise<AuthResult>;
  signOut(): Promise<void>;
  /** Permanently deletes the account server-side (App Store guideline 5.1.1(v)). */
  deleteAccount(): Promise<{ ok: true } | { ok: false; message: string }>;
  onSignedOut(listener: () => void): () => void;
}

/** Deep link that brings OAuth (Google / Apple on Android) back into the app. */
export const OAUTH_REDIRECT_URL = `${config.scheme}://auth/callback`;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const isValidEmail = (email: string) => EMAIL_RE.test(email.trim());

const message = (e: unknown, fallback = 'Something went wrong. Please try again.') =>
  e instanceof Error && e.message ? e.message : fallback;

// ─── Supabase implementation ──────────────────────────────────────────────────

function toAuthUser(user: User, fallbackName: string | null = null): AuthUser {
  const provider = (user.app_metadata?.provider as string | undefined) ?? 'email';
  const meta = user.user_metadata ?? {};
  const displayName =
    (meta.full_name as string | undefined) ?? (meta.name as string | undefined) ?? fallbackName ?? null;
  return {
    id: user.id,
    email: user.email ?? null,
    provider: (['apple', 'google', 'email'].includes(provider) ? provider : 'email') as AuthProvider,
    displayName,
  };
}

class SupabaseAuthService implements AuthService {
  readonly mode = 'supabase' as const;

  private get client() {
    if (!supabase) throw new Error('Supabase is not configured.');
    return supabase;
  }

  async getCurrentUser() {
    const { data } = await this.client.auth.getSession();
    return data.session ? toAuthUser(data.session.user) : null;
  }

  async isAppleAvailable() {
    if (Platform.OS === 'ios') return AppleAuthentication.isAvailableAsync();
    return Platform.OS === 'android' && config.appleSignInOnAndroid; // Apple's web OAuth flow via Supabase.
  }

  async signInWithApple(): Promise<AuthResult> {
    if (Platform.OS !== 'ios') return this.oauthBrowserFlow('apple');
    try {
      const rawNonce = Crypto.randomUUID();
      const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
        nonce: hashedNonce,
      });
      if (!credential.identityToken) return { status: 'error', message: 'Apple did not return an identity token.' };
      const { data, error } = await this.client.auth.signInWithIdToken({
        provider: 'apple',
        token: credential.identityToken,
        nonce: rawNonce,
      });
      if (error) return { status: 'error', message: error.message };
      // Apple only shares the name on the very first sign-in; persist it to the profile.
      const given = credential.fullName?.givenName ?? null;
      if (given) await this.client.auth.updateUser({ data: { full_name: given } });
      return { status: 'success', user: toAuthUser(data.user, given) };
    } catch (e) {
      if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return { status: 'cancelled' };
      return { status: 'error', message: message(e) };
    }
  }

  isGoogleAvailable() {
    return config.googleSignInEnabled;
  }

  signInWithGoogle() {
    return this.oauthBrowserFlow('google');
  }

  private async oauthBrowserFlow(provider: 'google' | 'apple'): Promise<AuthResult> {
    try {
      // Exactly the URL allowed in Supabase (Auth -> URL Configuration). Linking.createURL can vary
      // between builds (e.g. `manifest:///auth/callback`), and an unlisted URL makes Supabase fall
      // back to its Site URL (localhost:3000) instead of returning to the app.
      const redirectTo = OAUTH_REDIRECT_URL;
      const { data, error } = await this.client.auth.signInWithOAuth({
        provider,
        options: { redirectTo, skipBrowserRedirect: true },
      });
      if (error || !data.url) return { status: 'error', message: error?.message ?? 'Could not start sign-in.' };
      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type !== 'success') return { status: 'cancelled' };
      const { queryParams } = Linking.parse(result.url);
      const errorDescription = queryParams?.error_description;
      if (typeof errorDescription === 'string') return { status: 'error', message: errorDescription };
      const code = queryParams?.code;
      if (typeof code !== 'string') return { status: 'error', message: 'Sign-in did not return an authorization code.' };
      const exchanged = await this.client.auth.exchangeCodeForSession(code);
      if (exchanged.error) return { status: 'error', message: exchanged.error.message };
      return { status: 'success', user: toAuthUser(exchanged.data.user) };
    } catch (e) {
      return { status: 'error', message: message(e) };
    }
  }

  async sendEmailOtp(email: string) {
    if (!isValidEmail(email)) return { ok: false as const, message: 'Please enter a valid email address.' };
    const { error } = await this.client.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { shouldCreateUser: true },
    });
    return error ? { ok: false as const, message: error.message } : { ok: true as const };
  }

  async verifyEmailOtp(email: string, code: string): Promise<AuthResult> {
    const { data, error } = await this.client.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: code.trim(),
      type: 'email',
    });
    if (error || !data.user) return { status: 'error', message: error?.message ?? 'That code is not valid.' };
    return { status: 'success', user: toAuthUser(data.user) };
  }

  async signOut() {
    await this.client.auth.signOut();
  }

  async deleteAccount() {
    const { error } = await this.client.functions.invoke('delete-account', { method: 'POST' });
    if (error) return { ok: false as const, message: await functionErrorMessage(error) };
    await this.client.auth.signOut({ scope: 'local' });
    return { ok: true as const };
  }

  onSignedOut(listener: () => void) {
    const { data } = this.client.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') listener();
    });
    return () => data.subscription.unsubscribe();
  }
}

/** Turns an Edge Function failure into words a person can act on (not "non-2xx status code"). */
async function functionErrorMessage(error: unknown): Promise<string> {
  const response = (error as { context?: unknown }).context;
  if (response instanceof Response) {
    if (response.status === 404) return 'Account deletion is not set up on the server yet.';
    if (response.status === 401) return 'Your session has expired. Please sign out, sign in again and retry.';
    try {
      const body = (await response.clone().json()) as { error?: string; message?: string };
      if (body.error || body.message) return String(body.error ?? body.message);
    } catch {
      // Not JSON: fall through.
    }
    return `The server could not delete the account (error ${response.status}).`;
  }
  return message(error, 'Could not reach the server. Check your connection and try again.');
}

// ─── Mock implementation (Demo Mode) ──────────────────────────────────────────

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * A store/staging build without Supabase keys must never accept the demo code: that would let
 * anyone "sign in" with any email. Sign-in is refused instead (the release check blocks such builds).
 */
const SIGN_IN_UNAVAILABLE = 'Sign-in is not available right now. Please try again later.';

class MockAuthService implements AuthService {
  readonly mode = 'mock' as const;
  private signedOutListeners = new Set<() => void>();

  /** The user store persists the mock session, so there is nothing extra to restore here. */
  async getCurrentUser() {
    return null;
  }

  async isAppleAvailable() {
    return Platform.OS === 'ios' || (Platform.OS === 'android' && config.appleSignInOnAndroid);
  }

  private async mockUser(provider: AuthProvider, email: string | null): Promise<AuthResult> {
    if (config.storeBuild) return { status: 'error', message: SIGN_IN_UNAVAILABLE };
    await wait(650);
    return { status: 'success', user: { id: `demo-${createId()}`, email, provider, displayName: null } };
  }

  signInWithApple() {
    return this.mockUser('apple', 'demo.apple@privaterelay.appleid.com');
  }

  isGoogleAvailable() {
    return true;
  }

  signInWithGoogle() {
    return this.mockUser('google', 'demo.user@gmail.com');
  }

  async sendEmailOtp(email: string) {
    if (!isValidEmail(email)) return { ok: false as const, message: 'Please enter a valid email address.' };
    if (config.storeBuild) return { ok: false as const, message: SIGN_IN_UNAVAILABLE };
    await wait(500);
    return { ok: true as const };
  }

  async verifyEmailOtp(email: string, code: string): Promise<AuthResult> {
    if (config.storeBuild) return { status: 'error', message: SIGN_IN_UNAVAILABLE };
    if (code.trim() !== MOCK_OTP_CODE) {
      await wait(300);
      return { status: 'error', message: `Demo Mode: use the code ${MOCK_OTP_CODE}.` };
    }
    return this.mockUser('email', email.trim().toLowerCase());
  }

  async signOut() {
    await wait(200);
    this.signedOutListeners.forEach((l) => l());
  }

  async deleteAccount() {
    await wait(600);
    return { ok: true as const };
  }

  onSignedOut(listener: () => void) {
    this.signedOutListeners.add(listener);
    return () => {
      this.signedOutListeners.delete(listener);
    };
  }
}

export const auth: AuthService = supabase && !config.useMockAuth ? new SupabaseAuthService() : new MockAuthService();
