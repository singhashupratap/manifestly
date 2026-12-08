import { useEffect } from 'react';
import { translateText } from 'ml-translate';
import type { AffirmationLanguage } from '@/data/i18n';
import { useAffirmationStore } from '@/store/useAffirmationStore';

/**
 * Translates the user's own affirmations into the chosen language, on the device, and saves the result.
 * Runs one at a time; affirmations already translated are skipped. If translation is unavailable
 * (web, iOS, or the model can't be downloaded offline) the English text keeps showing.
 */
export function useCustomTranslations(language: AffirmationLanguage) {
  const custom = useAffirmationStore((s) => s.custom);
  const pending = language === 'en' ? [] : custom.filter((c) => !c.translations?.[language]);
  const key = pending.map((c) => `${c.id}:${c.text}`).join('|');

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    (async () => {
      for (const c of pending) {
        if (cancelled) return;
        // `{name}` is kept out of translation so it can still be personalised afterwards.
        const parts = c.text.split('{name}');
        const out = await Promise.all(parts.map((p) => (p.trim() ? translateText(p, 'en', language) : Promise.resolve(p))));
        if (cancelled || out.some((t) => t === null)) continue;
        const translated = parts
          .map((p, i) => (p.trim() ? `${p.match(/^\s*/)![0]}${out[i]}${p.match(/\s*$/)![0]}` : p))
          .join('{name}');
        useAffirmationStore.getState().setTranslation(c.id, c.text, language, translated);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, language]);
}
