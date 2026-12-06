import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { createJSONStorage, type StateStorage } from 'zustand/middleware';

/** JSON storage for Zustand `persist` (non-sensitive app state). */
export const zustandStorage = createJSONStorage(() => AsyncStorage);

/**
 * Secure key-value storage for auth sessions. iOS Keychain / Android Keystore values are
 * best kept under ~2 KB, but Supabase sessions are larger, so values are split into chunks.
 * Falls back to AsyncStorage on web, where SecureStore is unavailable.
 */
const CHUNK_SIZE = 1800;
const countKey = (key: string) => `${key}__chunks`;
const chunkKey = (key: string, i: number) => `${key}__${i}`;

/** SecureStore keys may only contain alphanumerics, ".", "-" and "_". */
const safeKey = (key: string) => key.replace(/[^A-Za-z0-9._-]/g, '_');

export const secureStorage: StateStorage<Promise<void>> & {
  getItem(key: string): Promise<string | null>;
} = {
  async getItem(rawKey) {
    const key = safeKey(rawKey);
    if (Platform.OS === 'web') return AsyncStorage.getItem(key);
    const countRaw = await SecureStore.getItemAsync(countKey(key));
    if (countRaw === null) return null;
    const count = Number.parseInt(countRaw, 10);
    if (!Number.isFinite(count) || count < 0) return null;
    const parts: string[] = [];
    for (let i = 0; i < count; i += 1) {
      const part = await SecureStore.getItemAsync(chunkKey(key, i));
      if (part === null) return null;
      parts.push(part);
    }
    return parts.join('');
  },
  async setItem(rawKey, value) {
    const key = safeKey(rawKey);
    if (Platform.OS === 'web') {
      await AsyncStorage.setItem(key, value);
      return;
    }
    await secureStorage.removeItem(rawKey);
    const count = Math.ceil(value.length / CHUNK_SIZE);
    for (let i = 0; i < count; i += 1) {
      await SecureStore.setItemAsync(chunkKey(key, i), value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE));
    }
    await SecureStore.setItemAsync(countKey(key), String(count));
  },
  async removeItem(rawKey) {
    const key = safeKey(rawKey);
    if (Platform.OS === 'web') {
      await AsyncStorage.removeItem(key);
      return;
    }
    const countRaw = await SecureStore.getItemAsync(countKey(key));
    const count = countRaw ? Number.parseInt(countRaw, 10) : 0;
    for (let i = 0; i < count; i += 1) await SecureStore.deleteItemAsync(chunkKey(key, i));
    await SecureStore.deleteItemAsync(countKey(key));
  },
};
