import { PHOTO_THEME_PREFIX, usePhotoThemeStore, type PhotoDim, type PhotoTheme } from '@/store/usePhotoThemeStore';
import type { BackgroundTheme, ThemePack, ThemePackId } from '@/types';

const diagonal = { start: { x: 0, y: 0 }, end: { x: 1, y: 1 } };
const vertical = { start: { x: 0.5, y: 0 }, end: { x: 0.5, y: 1 } };

/** 5 free minimalist themes. The first three are offered during onboarding. */
export const FREE_THEMES: BackgroundTheme[] = [
  {
    id: 'lavender-mist',
    name: 'Lavender Mist',
    tier: 'free',
    packId: null,
    colors: ['#F3E8FF', '#E4E1FB', '#D9E6FA'],
    ...diagonal,
    textColor: '#2B2340',
    mutedTextColor: 'rgba(43,35,64,0.62)',
    accent: '#7C6CF2',
    motion: 'none',
    isLight: true,
  },
  {
    id: 'blush-dawn',
    name: 'Blush Dawn',
    tier: 'free',
    packId: null,
    colors: ['#FFE9E3', '#FBDDE6', '#EBDDF7'],
    ...vertical,
    textColor: '#3B2430',
    mutedTextColor: 'rgba(59,36,48,0.6)',
    accent: '#D8738C',
    motion: 'none',
    isLight: true,
  },
  {
    id: 'sage-calm',
    name: 'Sage Calm',
    tier: 'free',
    packId: null,
    colors: ['#E8F1E8', '#D6E6DC', '#C9DDD6'],
    ...diagonal,
    textColor: '#1F3329',
    mutedTextColor: 'rgba(31,51,41,0.6)',
    accent: '#4F8A6E',
    motion: 'none',
    isLight: true,
  },
  {
    id: 'sky-serenity',
    name: 'Sky Serenity',
    tier: 'free',
    packId: null,
    colors: ['#E3F2FD', '#D3E5F8', '#E9E4FA'],
    ...vertical,
    textColor: '#1C2A40',
    mutedTextColor: 'rgba(28,42,64,0.6)',
    accent: '#4A86C8',
    motion: 'none',
    isLight: true,
  },
  {
    id: 'midnight-ink',
    name: 'Midnight Ink',
    tier: 'free',
    packId: null,
    colors: ['#1B1830', '#141226'],
    ...vertical,
    textColor: '#F4F0FF',
    mutedTextColor: 'rgba(244,240,255,0.62)',
    accent: '#A99CFF',
    motion: 'none',
    isLight: false,
  },
];

/** High-aesthetic scenic themes with subtle animated motion, unlocked by Pro or a one-time pack. */
export const PREMIUM_THEMES: BackgroundTheme[] = [
  {
    id: 'cosmic-aurora',
    name: 'Cosmic Aurora',
    tier: 'premium',
    packId: 'pack_cosmic',
    colors: ['#0B0A23', '#1E1458', '#3B1E7A', '#0E6B78'],
    locations: [0, 0.4, 0.72, 1],
    ...diagonal,
    textColor: '#F4F1FF',
    mutedTextColor: 'rgba(244,241,255,0.66)',
    accent: '#6FF0D6',
    motion: 'aurora',
    isLight: false,
  },
  {
    id: 'nebula-night',
    name: 'Nebula Night',
    tier: 'premium',
    packId: 'pack_cosmic',
    colors: ['#08061A', '#2A0F45', '#5A1A63'],
    ...vertical,
    textColor: '#FBEFFF',
    mutedTextColor: 'rgba(251,239,255,0.64)',
    accent: '#FF9BE6',
    motion: 'twinkle',
    isLight: false,
  },
  {
    id: 'golden-sunrise',
    name: 'Golden Sunrise',
    tier: 'premium',
    packId: 'pack_golden',
    colors: ['#FFD9A0', '#FFB38A', '#F28B82', '#B57BC6'],
    locations: [0, 0.35, 0.7, 1],
    ...vertical,
    textColor: '#3A1F1A',
    mutedTextColor: 'rgba(58,31,26,0.62)',
    accent: '#E8833A',
    motion: 'shimmer',
    isLight: true,
  },
  {
    id: 'desert-dusk',
    name: 'Desert Dusk',
    tier: 'premium',
    packId: 'pack_golden',
    colors: ['#F6C7A1', '#D98F7E', '#8C5A7A', '#3E3157'],
    locations: [0, 0.38, 0.72, 1],
    ...vertical,
    textColor: '#FFF4EC',
    mutedTextColor: 'rgba(255,244,236,0.7)',
    accent: '#FFD29A',
    motion: 'drift',
    isLight: false,
  },
  {
    id: 'peaceful-ocean',
    name: 'Peaceful Ocean',
    tier: 'premium',
    packId: 'pack_ocean',
    colors: ['#B9E8F2', '#5EB6D3', '#1F6F9C', '#0E3A5C'],
    locations: [0, 0.35, 0.7, 1],
    ...vertical,
    textColor: '#F2FBFF',
    mutedTextColor: 'rgba(242,251,255,0.72)',
    accent: '#9FF0FF',
    motion: 'waves',
    isLight: false,
  },
  {
    id: 'lagoon-glow',
    name: 'Lagoon Glow',
    tier: 'premium',
    packId: 'pack_ocean',
    colors: ['#D8FFF5', '#8EE3D5', '#4BB5C1'],
    ...diagonal,
    textColor: '#0E3B3F',
    mutedTextColor: 'rgba(14,59,63,0.62)',
    accent: '#14808B',
    motion: 'shimmer',
    isLight: true,
  },
  {
    id: 'zen-forest',
    name: 'Zen Forest',
    tier: 'premium',
    packId: 'pack_forest',
    colors: ['#DDEBC8', '#89B389', '#3F7458', '#1C3A2E'],
    locations: [0, 0.3, 0.68, 1],
    ...vertical,
    textColor: '#F4FFF6',
    mutedTextColor: 'rgba(244,255,246,0.72)',
    accent: '#C9F2A6',
    motion: 'drift',
    isLight: false,
  },
  {
    id: 'misty-bamboo',
    name: 'Misty Bamboo',
    tier: 'premium',
    packId: 'pack_forest',
    colors: ['#F1F6EC', '#CFE1C6', '#A3C3A0'],
    ...vertical,
    textColor: '#22361F',
    mutedTextColor: 'rgba(34,54,31,0.62)',
    accent: '#5C8C52',
    motion: 'shimmer',
    isLight: true,
  },
  {
    id: 'luxury-dark-gold',
    name: 'Luxury Dark Gold',
    tier: 'premium',
    packId: 'pack_luxe',
    colors: ['#0D0B08', '#1E1A12', '#3A2E17', '#14110B'],
    locations: [0, 0.45, 0.75, 1],
    ...diagonal,
    textColor: '#F6E7C1',
    mutedTextColor: 'rgba(246,231,193,0.66)',
    accent: '#D9B45A',
    motion: 'shimmer',
    isLight: false,
  },
  {
    id: 'champagne-silk',
    name: 'Champagne Silk',
    tier: 'premium',
    packId: 'pack_luxe',
    colors: ['#FBF4E6', '#EBD9B4', '#CFB27A'],
    ...diagonal,
    textColor: '#3A2C12',
    mutedTextColor: 'rgba(58,44,18,0.62)',
    accent: '#A67C2E',
    motion: 'shimmer',
    isLight: true,
  },
];

export const ALL_THEMES: BackgroundTheme[] = [...FREE_THEMES, ...PREMIUM_THEMES];

export const DEFAULT_THEME_ID = FREE_THEMES[0].id;

/** The 3 free themes offered in onboarding step 4. */
export const ONBOARDING_THEME_IDS = ['lavender-mist', 'blush-dawn', 'midnight-ink'] as const;

export const THEME_PACKS: ThemePack[] = [
  {
    id: 'pack_cosmic',
    productId: 'manifest_theme_pack_cosmic',
    name: 'Cosmic Pack',
    description: 'Aurora and nebula skies with gentle starlight motion.',
    themeIds: ['cosmic-aurora', 'nebula-night'],
    fallbackPrice: '$1.99',
  },
  {
    id: 'pack_golden',
    productId: 'manifest_theme_pack_golden',
    name: 'Golden Hour Pack',
    description: 'Warm sunrise and dusk gradients with a soft shimmer.',
    themeIds: ['golden-sunrise', 'desert-dusk'],
    fallbackPrice: '$1.99',
  },
  {
    id: 'pack_ocean',
    productId: 'manifest_theme_pack_ocean',
    name: 'Ocean Pack',
    description: 'Deep sea calm and lagoon light with slow wave motion.',
    themeIds: ['peaceful-ocean', 'lagoon-glow'],
    fallbackPrice: '$1.99',
  },
  {
    id: 'pack_forest',
    productId: 'manifest_theme_pack_forest',
    name: 'Zen Forest Pack',
    description: 'Grounding greens with drifting morning mist.',
    themeIds: ['zen-forest', 'misty-bamboo'],
    fallbackPrice: '$1.99',
  },
  {
    id: 'pack_luxe',
    productId: 'manifest_theme_pack_luxe',
    name: 'Luxury Gold Pack',
    description: 'Dark gold and champagne silk for a premium ritual.',
    themeIds: ['luxury-dark-gold', 'champagne-silk'],
    fallbackPrice: '$1.99',
  },
];

const themeIndex = new Map(ALL_THEMES.map((t) => [t.id, t]));
const packIndex = new Map(THEME_PACKS.map((p) => [p.id, p]));

export function getTheme(id: string | null | undefined): BackgroundTheme {
  if (id?.startsWith(PHOTO_THEME_PREFIX)) {
    const photo = usePhotoThemeStore.getState().photos.find((p) => p.id === id);
    if (photo) return photoTheme(photo);
  }
  return (id && themeIndex.get(id)) || FREE_THEMES[0];
}

/** Darkening over a photo, light at the top and stronger behind the text. */
const PHOTO_SHADE: Record<PhotoDim, readonly [string, string, ...string[]]> = {
  soft: ['rgba(10,6,20,0.12)', 'rgba(10,6,20,0.3)', 'rgba(10,6,20,0.45)'],
  medium: ['rgba(10,6,20,0.25)', 'rgba(10,6,20,0.45)', 'rgba(10,6,20,0.6)'],
  strong: ['rgba(10,6,20,0.45)', 'rgba(10,6,20,0.62)', 'rgba(10,6,20,0.75)'],
};

/** A user's photo as a theme. Pro only: premium with no pack, so packs can't unlock it. */
export function photoTheme(photo: PhotoTheme): BackgroundTheme {
  return {
    id: photo.id,
    name: 'My photo',
    tier: 'premium',
    packId: null,
    colors: PHOTO_SHADE[photo.dim],
    ...vertical,
    textColor: '#FFFFFF',
    mutedTextColor: 'rgba(255,255,255,0.8)',
    accent: '#F3DA97',
    motion: 'none',
    isLight: false,
    image: photo.uri,
  };
}

export function getThemePack(id: ThemePackId): ThemePack {
  const pack = packIndex.get(id);
  if (!pack) throw new Error(`Unknown theme pack: ${id}`);
  return pack;
}

export function getPackByProductId(productId: string): ThemePack | undefined {
  return THEME_PACKS.find((p) => p.productId === productId);
}
