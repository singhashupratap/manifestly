import type { Affirmation, AffirmationCategory, AffirmationCategoryId, GoalId } from '@/types';

export const AFFIRMATION_CATEGORIES: AffirmationCategory[] = [
  { id: 'everyday', title: 'Everyday Calm', description: 'Gentle daily grounding', emoji: '☀️', isFree: true },
  { id: 'wealth', title: 'Wealth & Abundance', description: 'Money flows to me', emoji: '💰', isFree: false },
  { id: 'career', title: 'Career Growth', description: 'Purpose and progress', emoji: '🚀', isFree: false },
  { id: 'health', title: 'Health & Peace', description: 'Body and mind at ease', emoji: '🌿', isFree: false },
  { id: 'love', title: 'Love & Relationships', description: 'Open, loving connection', emoji: '💗', isFree: false },
  { id: 'confidence', title: 'Self-Confidence', description: 'Unshakable self-belief', emoji: '✨', isFree: false },
  { id: 'gratitude', title: 'Gratitude', description: 'Appreciate what is here', emoji: '🙏', isFree: false },
  { id: 'sleep', title: 'Restful Sleep', description: 'Let the day go', emoji: '🌙', isFree: false },
];

const raw: Record<AffirmationCategoryId, string[]> = {
  everyday: [
    'I am exactly where I need to be today.',
    'I breathe in calm and breathe out tension.',
    'Today I choose progress over perfection.',
    'I am worthy of good things, {name}, starting now.',
    'My mind is clear, my heart is open.',
    'I trust the timing of my life.',
    'I meet this day with curiosity and kindness.',
    'Small steps every day create a beautiful life.',
    'I am allowed to rest and still be powerful.',
    'Everything I need is already within me.',
    'I release what I cannot control.',
    'I am becoming the best version of myself.',
    'Peace begins with this breath.',
    'I give myself permission to shine.',
  ],
  wealth: [
    'Money flows to me easily and abundantly.',
    'I am a magnet for prosperity and opportunity.',
    'I deserve financial freedom and I claim it.',
    'Every day my wealth grows in expected and unexpected ways.',
    'I make wise, confident decisions with money.',
    'Abundance is my natural state.',
    'I am open to receiving all the wealth life offers me.',
    'My income is constantly increasing.',
    'I use money to create good in my life and in the world.',
    'There is more than enough for me and for everyone.',
    'I am grateful for the money I have and the money on its way.',
    'Wealth and I are friends, {name}.',
  ],
  career: [
    'I am talented, capable and valued at work.',
    'Opportunities find me because I am prepared.',
    'My work makes a meaningful difference.',
    'I speak up with clarity and confidence.',
    'I am growing into leadership with every challenge.',
    'Success comes naturally when I follow my purpose.',
    'I attract mentors, partners and doors that open.',
    'I am paid well for the value I create.',
    'I finish what I start and I do it well.',
    'Every setback is redirecting me to something better.',
    'My ideas matter and I share them boldly.',
    'I am building a career I am proud of.',
  ],
  health: [
    'My body is strong, healthy and full of energy.',
    'I nourish myself with love and good choices.',
    'Every cell in my body vibrates with health.',
    'I am calm, centred and at peace.',
    'I listen to my body and give it what it needs.',
    'Healing is happening within me right now.',
    'I sleep deeply and wake up refreshed.',
    'Movement is a celebration of what my body can do.',
    'My mind is peaceful and my breath is steady.',
    'I release stress with every exhale.',
    'I am grateful for this body that carries me.',
    'Peace is my default, {name}.',
  ],
  love: [
    'I am worthy of deep, genuine love.',
    'I give and receive love freely.',
    'My relationships are kind, honest and supportive.',
    'I attract people who see and celebrate me.',
    'Love surrounds me everywhere I go.',
    'I love myself first, and that love overflows.',
    'My heart is open and safe.',
    'I communicate with patience and understanding.',
    'The right people are drawn into my life.',
    'I am a loving presence for the people I care about.',
    'I forgive easily and love generously.',
    'I am cherished exactly as I am.',
  ],
  confidence: [
    'I believe in myself and my abilities.',
    'I am bold, brave and unstoppable.',
    'My voice deserves to be heard.',
    'I trust myself to handle whatever comes.',
    'I walk into every room with quiet confidence.',
    'I am enough, just as I am.',
    'I celebrate my wins, big and small.',
    'Fear does not lead me; courage does.',
    'I am proud of how far I have come.',
    'I choose to see myself through loving eyes.',
    'I set boundaries with grace and strength.',
    'You are powerful beyond measure, {name}.',
  ],
  gratitude: [
    'I am grateful for this moment and all it holds.',
    'Thank you for the simple joys of today.',
    'Gratitude turns what I have into enough.',
    'I notice the beauty that surrounds me.',
    'I am thankful for the lessons and the blessings.',
    'My life is full of quiet miracles.',
    'I appreciate the people who love me.',
    'Every breath is a gift I receive with thanks.',
    'I am grateful for the person I am becoming.',
    'Thank you, life, for always supporting me.',
  ],
  sleep: [
    'I release today and welcome deep rest.',
    'My body is heavy, warm and relaxed.',
    'I am safe, I am held, I can let go.',
    'Tomorrow will take care of itself.',
    'I fall asleep easily and sleep peacefully.',
    'Every exhale carries me deeper into rest.',
    'My mind is quiet like a still lake.',
    'I did enough today. I am enough.',
    'Sweet dreams are on their way to me.',
    'I wake up renewed and ready.',
  ],
};

export const AFFIRMATIONS: Affirmation[] = (Object.keys(raw) as AffirmationCategoryId[]).flatMap((category) =>
  raw[category].map((text, i) => ({ id: `${category}-${i + 1}`, text, category })),
);

const byId = new Map(AFFIRMATIONS.map((a) => [a.id, a]));

export function getAffirmation(id: string): Affirmation | undefined {
  return byId.get(id);
}

export function getCategory(id: AffirmationCategoryId): AffirmationCategory {
  return AFFIRMATION_CATEGORIES.find((c) => c.id === id) ?? AFFIRMATION_CATEGORIES[0];
}

/** Default feed categories for a new user: the free category plus the goals they picked. */
export function categoriesForGoals(goals: GoalId[]): AffirmationCategoryId[] {
  return ['everyday', ...goals];
}
