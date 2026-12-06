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
];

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
