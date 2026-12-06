import { Platform } from 'react-native';

/**
 * Replaces `{name}` tokens with the user's first name. Without a name, the token and its
 * adjoining comma are removed and the sentence is re-capitalised:
 *   "You are ready, {name}." -> "You are ready."   "{name}, breathe in." -> "Breathe in."
 */
export function personalize(text: string, name: string | null | undefined): string {
  const trimmed = name?.trim();
  if (trimmed) return text.replace(/\{name\}/g, trimmed);
  const stripped = text
    .replace(/,\s*\{name\}/g, '')
    .replace(/\{name\},\s*/g, '')
    .replace(/\{name\}/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return stripped.charAt(0).toUpperCase() + stripped.slice(1);
}

export function firstNameOf(full: string | null | undefined): string {
  return (full ?? '').trim().split(/\s+/)[0] ?? '';
}

const SYSTEM_FONT = Platform.select({ ios: 'System', android: 'sans-serif', default: 'system-ui, sans-serif' });

/** Devanagari, Bengali, Tamil, Telugu and other Indic scripts. */
const INDIC = /[ऀ-෿]/;

export function isIndicScript(text: string): boolean {
  return INDIC.test(text);
}

/**
 * Indic scripts join letters into clusters; decorative Latin fonts and letter-spacing break
 * that shaping. For such text, use the system font (which carries the script) with no tracking
 * and a taller line height for vowel signs above and below the line.
 */
export function scriptSafeStyle(text: string, fontSize: number) {
  if (!isIndicScript(text)) return null;
  return { fontFamily: SYSTEM_FONT, fontWeight: '500' as const, letterSpacing: 0, lineHeight: Math.round(fontSize * 1.6) };
}
