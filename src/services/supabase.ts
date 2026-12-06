import { AppState, Platform } from 'react-native';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { config } from '@/lib/config';
import { secureStorage } from '@/lib/storage';

/**
 * Supabase client, created only when credentials are configured (null in Demo Mode).
 * Sessions are stored encrypted in Keychain/Keystore and refreshed only while the app is foregrounded.
 */
export const supabase: SupabaseClient | null =
  config.useMockAuth || !config.supabaseUrl || !config.supabaseAnonKey
    ? null
    : createClient(config.supabaseUrl, config.supabaseAnonKey, {
        auth: {
          storage: secureStorage,
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
          flowType: 'pkce',
        },
      });

if (supabase && Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
