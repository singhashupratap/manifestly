import { requireOptionalNativeModule } from 'expo';

interface MLTranslateNative {
  translate(text: string, source: string, target: string): Promise<string>;
}

const native = requireOptionalNativeModule<MLTranslateNative>('MLTranslate');

/** True when on-device translation is available (Android dev/production builds). */
export const isTranslationAvailable = native !== null;

/** Translates `text` on the device. Resolves to null when translation is unavailable or fails. */
export async function translateText(text: string, source: string, target: string): Promise<string | null> {
  if (!native || source === target) return null;
  try {
    const out = await native.translate(text, source, target);
    return out?.trim() ? out.trim() : null;
  } catch {
    return null;
  }
}
