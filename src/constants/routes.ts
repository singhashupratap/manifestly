import type { Href } from 'expo-router';

/**
 * Tab routes built in later steps (Audio = Step 5, Vision = Step 6, Profile = Step 7).
 * Cast to Href so links compile before their route files exist; once a file is added the
 * generated route types cover it and the cast is a no-op.
 */
export const TAB_ROUTES = {
  home: '/' as Href,
  audio: '/audio' as Href,
  vision: '/vision' as Href,
  profile: '/profile' as Href,
} as const;
