import type { Href } from 'expo-router';

/** Bottom tab destinations. */
export const TAB_ROUTES = {
  home: '/home',
  audio: '/audio',
  vision: '/vision',
  profile: '/profile',
} as const satisfies Record<string, Href>;
