import type { GoalId, VisionCategory } from '@/types';

export interface GoalOption {
  id: GoalId;
  title: string;
  emoji: string;
}

export const GOALS: GoalOption[] = [
  { id: 'wealth', title: 'Wealth & Abundance', emoji: '💰' },
  { id: 'career', title: 'Career Growth', emoji: '🚀' },
  { id: 'health', title: 'Health & Peace', emoji: '🌿' },
  { id: 'love', title: 'Love & Relationships', emoji: '💗' },
  { id: 'confidence', title: 'Self-Confidence', emoji: '✨' },
];

export const VISION_CATEGORIES: { id: VisionCategory; title: string; emoji: string }[] = [
  { id: 'career', title: 'Career', emoji: '💼' },
  { id: 'travel', title: 'Travel', emoji: '✈️' },
  { id: 'home', title: 'Home', emoji: '🏡' },
  { id: 'health', title: 'Health', emoji: '🧘' },
  { id: 'love', title: 'Love', emoji: '💞' },
  { id: 'wealth', title: 'Wealth', emoji: '💎' },
  /** Anything else you are calling in: a car, land, a person, a special moment. */
  { id: 'wishes', title: 'Wishes', emoji: '🌠' },
];

/** Longest text a vision photo can carry. */
export const VISION_TEXT_MAX = 140;

/** Ready-made lines to write on a vision photo, per category (present tense, as if it is already true). */
export const VISION_TEXT_IDEAS: Record<VisionCategory, string[]> = {
  career: ['I love the work I do', 'I lead with confidence', 'My business is thriving', 'I got the promotion'],
  travel: ['I explore the world freely', 'Waking up somewhere new', 'Bali, here I am', 'Life is an adventure'],
  home: ['Welcome to my dream home', 'My home is full of light', 'I live by the ocean', 'A peaceful home, a peaceful me'],
  health: ['Strong, healthy and full of energy', 'I love my body', 'I glow from within', 'Calm mind, strong body'],
  love: ['I am deeply loved', 'Love flows to me easily', 'My family is happy and close', 'I attract my soulmate'],
  wealth: ['Money flows to me easily', 'I am financially free', 'Debt-free and abundant', 'I am a money magnet'],
  wishes: ['My dream car is mine', 'I own my own land', 'This is already mine', 'Thank you, Universe, it is done'],
};

export const JOURNAL_PROMPTS = {
  gratitude: 'I am grateful for…',
  manifesting: 'Today I am manifesting…',
  reflection: 'One small step I will take…',
} as const;

/** Rotating prompts for the 1-minute gratitude ritual step. */
export const GRATITUDE_PROMPTS = [
  'Name one person who made your life lighter recently.',
  'What is something your body did for you today?',
  'Which small comfort are you thankful for right now?',
  'What is a challenge that helped you grow?',
  'What made you smile in the last 24 hours?',
  'Which part of your home brings you peace?',
  'What opportunity are you grateful to have?',
  'What skill or talent are you thankful for?',
  'Which memory still warms your heart?',
  'What in nature took your breath away recently?',
];

/** Ready-made wishes for the onboarding "Make a wish" step, written as if already true. */
export const WISH_IDEAS: { emoji: string; text: string }[] = [
  { emoji: '🚗', text: 'My dream car is mine' },
  { emoji: '🏡', text: 'I live in my dream home' },
  { emoji: '🌾', text: 'I own my own land' },
  { emoji: '💍', text: 'I am with the love of my life' },
  { emoji: '💼', text: 'I got my dream job' },
  { emoji: '✈️', text: 'I travel the world freely' },
  { emoji: '💰', text: 'Money flows to me with ease' },
  { emoji: '👶', text: 'Our family is blessed with a baby' },
];

export const WISH_MAX_LENGTH = 90;
