import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { canAddCustomAffirmation } from '@/features/gating';
import { createId } from '@/lib/id';
import { zustandStorage } from '@/lib/storage';
import type { Affirmation, GateResult } from '@/types';
import { getTier } from './useSubscriptionStore';
import { track } from '@/services/analytics';

export const CUSTOM_AFFIRMATION_MAX_LENGTH = 160;

export interface CustomAffirmation {
  id: string;
  text: string;
  createdAt: string;
  /** On-device translations of `text`, by language code (cleared when the text changes). */
  translations?: Partial<Record<string, string>>;
}

interface AffirmationState {
  /** The user's own affirmations, oldest first. */
  custom: CustomAffirmation[];
  addCustom(text: string): GateResult & { item?: CustomAffirmation };
  updateCustom(id: string, text: string): void;
  removeCustom(id: string): void;
  setTranslation(id: string, text: string, lang: string, translated: string): void;
}

const clean = (text: string) => text.replace(/\s+/g, ' ').trim().slice(0, CUSTOM_AFFIRMATION_MAX_LENGTH);

export const useAffirmationStore = create<AffirmationState>()(
  persist(
    (set, get) => ({
      custom: [],

      addCustom: (text) => {
        const gate = canAddCustomAffirmation(getTier(), get().custom.length);
        const value = clean(text);
        if (!gate.allowed || !value) return gate;
        const item: CustomAffirmation = { id: `custom-${createId()}`, text: value, createdAt: new Date().toISOString() };
        set((s) => ({ custom: [...s.custom, item] }));
        track('affirmation_created');
        return { ...gate, item };
      },

      updateCustom: (id, text) => {
        const value = clean(text);
        if (!value) return;
        set((s) => ({ custom: s.custom.map((c) => (c.id === id ? { ...c, text: value, translations: undefined } : c)) }));
      },

      removeCustom: (id) => set((s) => ({ custom: s.custom.filter((c) => c.id !== id) })),

      // `text` guards against a translation finishing after the user edited the affirmation.
      setTranslation: (id, text, lang, translated) =>
        set((s) => ({
          custom: s.custom.map((c) =>
            c.id === id && c.text === text ? { ...c, translations: { ...c.translations, [lang]: translated } } : c,
          ),
        })),
    }),
    { name: 'affirmations.v1', version: 1, storage: zustandStorage, partialize: (s) => ({ custom: s.custom }) },
  ),
);

export const resetAffirmationStore = () => useAffirmationStore.setState({ custom: [] });

/** Custom affirmations as feed items (category `everyday` so every plan can show them). */
export function toAffirmation(c: CustomAffirmation): Affirmation {
  return { id: c.id, text: c.text, category: 'everyday', custom: true, translations: c.translations };
}
