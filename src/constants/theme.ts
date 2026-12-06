import { Platform } from 'react-native';
// Per-weight imports so only the 8 fonts we use are bundled (the package root pulls in all 36).
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { PlayfairDisplay_400Regular } from '@expo-google-fonts/playfair-display/400Regular';
import { PlayfairDisplay_400Regular_Italic } from '@expo-google-fonts/playfair-display/400Regular_Italic';
import { PlayfairDisplay_500Medium } from '@expo-google-fonts/playfair-display/500Medium';
import { PlayfairDisplay_600SemiBold } from '@expo-google-fonts/playfair-display/600SemiBold';

/**
 * Design tokens. A calm, luxury-wellness palette: soft lavender light mode,
 * deep indigo night mode, and a restrained gold accent used only for Pro.
 */

export interface Palette {
  /** Screen background (under the theme backdrop when it is shown across the app). */
  background: string;
  /** Always opaque: modals, footers and navigation transitions. */
  backgroundSolid: string;
  backgroundAlt: string;
  surface: string;
  surfaceElevated: string;
  /** Translucent fill for glass cards (pair with a BlurView). */
  glass: string;
  glassBorder: string;
  text: string;
  textMuted: string;
  textSubtle: string;
  primary: string;
  primarySoft: string;
  onPrimary: string;
  gold: string;
  goldSoft: string;
  success: string;
  danger: string;
  border: string;
  overlay: string;
  tabBar: string;
  /** Background gradient for full-screen flows (welcome, onboarding, paywall). */
  heroGradient: readonly [string, string, ...string[]];
}

export const palettes: Record<'light' | 'dark', Palette> = {
  light: {
    background: '#F7F3FB',
    backgroundSolid: '#F7F3FB',
    backgroundAlt: '#EFE8F7',
    surface: '#FFFFFF',
    surfaceElevated: '#FFFFFF',
    glass: 'rgba(255,255,255,0.62)',
    glassBorder: 'rgba(255,255,255,0.85)',
    text: '#1E1A2E',
    textMuted: '#5E5873',
    textSubtle: '#938DA6',
    primary: '#7C6CF2',
    primarySoft: '#ECE8FE',
    onPrimary: '#FFFFFF',
    gold: '#C9A24E',
    goldSoft: '#F7EDD6',
    success: '#3FA77A',
    danger: '#E0565B',
    border: '#E6DFF0',
    overlay: 'rgba(20,16,36,0.45)',
    tabBar: 'rgba(255,255,255,0.88)',
    heroGradient: ['#F9E9F1', '#ECE6FD', '#DCEBFB'],
  },
  dark: {
    background: '#120F1F',
    backgroundSolid: '#120F1F',
    backgroundAlt: '#1A1630',
    surface: '#1E1A33',
    surfaceElevated: '#262142',
    glass: 'rgba(38,33,66,0.55)',
    glassBorder: 'rgba(255,255,255,0.10)',
    text: '#F5F2FF',
    textMuted: '#B7B0CF',
    textSubtle: '#7F7899',
    primary: '#9C8FFF',
    primarySoft: '#2C2652',
    onPrimary: '#12101F',
    gold: '#E1BE6A',
    goldSoft: '#3A3020',
    success: '#5CC79A',
    danger: '#FF7A7F',
    border: '#2E2850',
    overlay: 'rgba(0,0,0,0.6)',
    tabBar: 'rgba(22,19,40,0.9)',
    heroGradient: ['#1C1336', '#15193A', '#0F1A2E'],
  },
};

/**
 * Palette used when the chosen background theme is shown behind every screen:
 * text follows the theme's lightness, and cards turn translucent so the theme shows through.
 */
const themedCache = new Map<string, { scheme: 'light' | 'dark'; colors: Palette }>();

export function themedPalette(theme: { isLight: boolean; colors: readonly string[]; image?: string }): { scheme: 'light' | 'dark'; colors: Palette } {
  // Cached so the same theme always yields the same object (stable for memo / effect deps).
  const key = `${theme.isLight}|${theme.image ? 'img' : theme.colors.join(',')}`;
  const cached = themedCache.get(key);
  if (cached) return cached;
  const result = buildThemedPalette(theme);
  themedCache.set(key, result);
  return result;
}

function buildThemedPalette(theme: { isLight: boolean; colors: readonly string[]; image?: string }): { scheme: 'light' | 'dark'; colors: Palette } {
  const scheme = theme.isLight ? 'light' : 'dark';
  const base = palettes[scheme];
  const solid = theme.image ? base.background : (theme.colors[1] ?? theme.colors[0]);
  const colors: Palette = theme.isLight
    ? {
        ...base,
        background: solid,
        backgroundSolid: solid,
        backgroundAlt: 'rgba(255,255,255,0.5)',
        surface: 'rgba(255,255,255,0.78)',
        border: 'rgba(30,26,46,0.09)',
      }
    : {
        ...base,
        background: solid,
        backgroundSolid: solid,
        backgroundAlt: 'rgba(255,255,255,0.1)',
        surface: 'rgba(18,14,32,0.55)',
        border: 'rgba(255,255,255,0.14)',
        textMuted: '#C9C3DE',
        textSubtle: '#9690B0',
      };
  return { scheme, colors };
}

export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radii = {
  sm: 10,
  md: 16,
  lg: 20,
  /** Equivalent of Tailwind `rounded-3xl`. */
  xl: 24,
  xxl: 32,
  pill: 999,
} as const;

export const fontFamilies = {
  sans: 'Inter_400Regular',
  sansMedium: 'Inter_500Medium',
  sansSemiBold: 'Inter_600SemiBold',
  sansBold: 'Inter_700Bold',
  serif: 'PlayfairDisplay_400Regular',
  serifItalic: 'PlayfairDisplay_400Regular_Italic',
  serifMedium: 'PlayfairDisplay_500Medium',
  serifSemiBold: 'PlayfairDisplay_600SemiBold',
} as const;

/** Pass to `useFonts()` in the root layout. Keys must match `fontFamilies` values. */
export const fontAssets = {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  PlayfairDisplay_400Regular,
  PlayfairDisplay_400Regular_Italic,
  PlayfairDisplay_500Medium,
  PlayfairDisplay_600SemiBold,
};

export type AffirmationFont = 'serif' | 'sans';

export const typography = {
  display: { fontFamily: fontFamilies.serifMedium, fontSize: 34, lineHeight: 42, letterSpacing: -0.4 },
  title: { fontFamily: fontFamilies.serifMedium, fontSize: 26, lineHeight: 34, letterSpacing: -0.2 },
  heading: { fontFamily: fontFamilies.sansSemiBold, fontSize: 18, lineHeight: 24 },
  body: { fontFamily: fontFamilies.sans, fontSize: 16, lineHeight: 24 },
  bodyMedium: { fontFamily: fontFamilies.sansMedium, fontSize: 16, lineHeight: 24 },
  label: { fontFamily: fontFamilies.sansSemiBold, fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: fontFamilies.sans, fontSize: 13, lineHeight: 18 },
  overline: {
    fontFamily: fontFamilies.sansSemiBold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1.4,
    textTransform: 'uppercase' as const,
  },
  affirmationSerif: { fontFamily: fontFamilies.serifMedium, fontSize: 30, lineHeight: 42, letterSpacing: -0.2 },
  affirmationSans: { fontFamily: fontFamilies.sansSemiBold, fontSize: 26, lineHeight: 36, letterSpacing: -0.3 },
} as const;

export function shadow(level: 1 | 2 | 3, color = '#2A1E5C') {
  const map = {
    1: { opacity: 0.06, radius: 8, y: 2, elevation: 2 },
    2: { opacity: 0.1, radius: 16, y: 6, elevation: 5 },
    3: { opacity: 0.16, radius: 28, y: 12, elevation: 10 },
  } as const;
  const s = map[level];
  return Platform.select({
    ios: {
      shadowColor: color,
      shadowOpacity: s.opacity,
      shadowRadius: s.radius,
      shadowOffset: { width: 0, height: s.y },
    },
    default: { elevation: s.elevation },
  });
}

export const motion = {
  fast: 180,
  normal: 280,
  slow: 450,
  spring: { damping: 18, stiffness: 180, mass: 0.9 },
} as const;

/** Minimum comfortable touch target (Apple HIG 44pt / Material 48dp). */
export const HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 } as const;
export const TAB_BAR_HEIGHT = 64;
