import type { Affirmation, AffirmationCategoryId } from '@/types';
import { bn } from './bn';
import { de } from './de';
import { es } from './es';
import { fr } from './fr';
import { hi } from './hi';
import { pt } from './pt';
import { ta } from './ta';
import { te } from './te';
import type { AffirmationTranslations } from './types';

export type AffirmationLanguage = 'en' | 'hi' | 'bn' | 'ta' | 'te' | 'es' | 'pt' | 'fr' | 'de';
/** Grammatical form for languages with gendered words ("masc/fem" in the source text). */
export type GrammarForm = 'm' | 'f';

export const AFFIRMATION_LANGUAGES: {
  id: AffirmationLanguage;
  label: string;
  native: string;
  short: string;
  gendered: boolean;
  /** BCP-47 tag used for text-to-speech voices. */
  speech: string;
}[] = [
  { id: 'en', label: 'English', native: 'English', short: 'EN', gendered: false, speech: 'en-US' },
  { id: 'hi', label: 'Hindi', native: 'हिन्दी', short: 'हिं', gendered: true, speech: 'hi-IN' },
  { id: 'bn', label: 'Bengali', native: 'বাংলা', short: 'বাং', gendered: false, speech: 'bn-IN' },
  { id: 'ta', label: 'Tamil', native: 'தமிழ்', short: 'தமி', gendered: true, speech: 'ta-IN' },
  { id: 'te', label: 'Telugu', native: 'తెలుగు', short: 'తెలు', gendered: true, speech: 'te-IN' },
  { id: 'es', label: 'Spanish', native: 'Español', short: 'ES', gendered: true, speech: 'es-ES' },
  { id: 'pt', label: 'Portuguese', native: 'Português', short: 'PT', gendered: true, speech: 'pt-BR' },
  { id: 'fr', label: 'French', native: 'Français', short: 'FR', gendered: true, speech: 'fr-FR' },
  { id: 'de', label: 'German', native: 'Deutsch', short: 'DE', gendered: false, speech: 'de-DE' },
];

const TABLES: Record<Exclude<AffirmationLanguage, 'en'>, AffirmationTranslations> = { hi, bn, ta, te, es, pt, fr, de };

/** Lookup by affirmation id ("wealth-3"), built once per language on first use. */
const cache = new Map<AffirmationLanguage, Map<string, string>>();
function tableFor(lang: Exclude<AffirmationLanguage, 'en'>): Map<string, string> {
  let map = cache.get(lang);
  if (!map) {
    map = new Map();
    for (const [category, lines] of Object.entries(TABLES[lang]) as [AffirmationCategoryId, string[]][]) {
      lines.forEach((text, i) => map!.set(`${category}-${i + 1}`, text));
    }
    cache.set(lang, map);
  }
  return map;
}

/** Picks one side of every "masc/fem" pair. Punctuation after the pair is kept. */
export function applyGrammarForm(text: string, form: GrammarForm): string {
  return text.replace(/([^\s/.,;:!?।]+)\/([^\s/.,;:!?।]+)/g, (_, m: string, f: string) => (form === 'f' ? f : m));
}

/** The affirmation's text in the chosen language (custom affirmations are shown as written). */
export function localizedText(a: Affirmation, lang: AffirmationLanguage, form: GrammarForm = 'm'): string {
  if (lang === 'en' || a.custom) return a.text;
  const text = tableFor(lang).get(a.id);
  return text ? applyGrammarForm(text, form) : a.text;
}

/** Device language if we have translations for it, else English. */
export function defaultAffirmationLanguage(locale: string): AffirmationLanguage {
  const code = locale.slice(0, 2).toLowerCase();
  return AFFIRMATION_LANGUAGES.some((l) => l.id === code) ? (code as AffirmationLanguage) : 'en';
}

export function languageMeta(lang: AffirmationLanguage) {
  return AFFIRMATION_LANGUAGES.find((l) => l.id === lang) ?? AFFIRMATION_LANGUAGES[0];
}
