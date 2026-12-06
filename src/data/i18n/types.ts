import type { AffirmationCategoryId } from '@/types';

/** Per-category lists in exactly the same order as the English source. */
export type AffirmationTranslations = Record<AffirmationCategoryId, string[]>;
