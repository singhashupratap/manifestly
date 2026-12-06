import { AFFIRMATIONS } from '@/data/affirmations';
import { canUseCategory } from '@/features/gating';
import { daySeed, toDayKey } from '@/lib/dates';
import type { Affirmation, AffirmationCategoryId, PlanTier } from '@/types';

export type FeedSource =
  | { kind: 'mix'; categories: AffirmationCategoryId[] }
  | { kind: 'favorites'; ids: string[] }
  | { kind: 'custom' };

function seededShuffle<T>(items: T[], seed: number): T[] {
  const out = [...items];
  let s = seed || 1;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export interface FeedItem {
  key: string;
  affirmation: Affirmation;
}

/**
 * Builds the Home feed: only categories the plan unlocks, in a stable per-day order so
 * "today's affirmation" stays the same all day. Repeats the pool so swiping never dead-ends.
 * The user's own affirmations (`custom`, already limited to what the plan shows) come first.
 */
export function buildFeed(source: FeedSource, tier: PlanTier, day: string = toDayKey(), custom: Affirmation[] = []): FeedItem[] {
  let pool: Affirmation[];
  if (source.kind === 'custom') return custom.map((a) => ({ key: a.id, affirmation: a }));
  if (source.kind === 'favorites') {
    const order = new Map(source.ids.map((id, i) => [id, i]));
    pool = [...custom, ...AFFIRMATIONS].filter((a) => order.has(a.id) && canUseCategory(tier, a.category).allowed).sort(
      (a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0),
    );
    return pool.map((a) => ({ key: a.id, affirmation: a }));
  }
  const allowed = source.categories.filter((c) => canUseCategory(tier, c).allowed);
  const categories: AffirmationCategoryId[] = allowed.length > 0 ? allowed : ['everyday'];
  pool = seededShuffle(
    AFFIRMATIONS.filter((a) => categories.includes(a.category)),
    daySeed(day),
  );
  const rounds = pool.length < 20 ? 4 : 2;
  const own = custom.map((a) => ({ key: `own-${a.id}`, affirmation: a }));
  return own.concat(Array.from({ length: rounds }, (_, r) => (r === 0 ? pool : seededShuffle(pool, daySeed(day) + r))).flatMap(
    (round, r) => round.map((a) => ({ key: `${r}-${a.id}`, affirmation: a })),
  ));
}
