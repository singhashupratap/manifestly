import type { Meditation, MeditationCategory, MeditationCategoryId, MeditationCue } from '@/types';

export const MEDITATION_CATEGORIES: MeditationCategory[] = [
  { id: 'morning', title: 'Morning Alignment', subtitle: 'Set your intention', gradient: ['#FFE3B3', '#FFB8A0', '#F59AB5'] },
  { id: 'anxiety', title: 'Anxiety Reset', subtitle: 'Return to calm', gradient: ['#CDEFE5', '#9FD8E0', '#86B8E8'] },
  { id: 'sleep', title: 'Deep Sleep', subtitle: 'Drift off gently', gradient: ['#3B3A7A', '#272456', '#151436'] },
  { id: 'wealth', title: 'Wealth Mindset', subtitle: 'Embody abundance', gradient: ['#F6E2A8', '#D9B45A', '#9C7A2E'] },
];

/**
 * Spreads guidance lines evenly across a session. The first cue appears immediately and the
 * last one 20 seconds before the end, so the closing line is always seen.
 */
function timeline(durationSec: number, lines: string[]): MeditationCue[] {
  if (lines.length === 1) return [{ at: 0, text: lines[0] }];
  const last = Math.max(0, durationSec - 20);
  return lines.map((text, i) => ({ at: Math.round((last * i) / (lines.length - 1)), text }));
}

interface Def {
  id: string;
  title: string;
  description: string;
  category: MeditationCategoryId;
  minutes: number;
  bed: string;
  isFree: boolean;
  lines: string[];
}

const defs: Def[] = [
  // Morning Alignment
  {
    id: 'morning-intention',
    title: 'Five-Minute Intention',
    description: 'Wake up your body and choose how today will feel.',
    category: 'morning',
    minutes: 5,
    bed: 'gentle-piano',
    isFree: true,
    lines: [
      'Welcome, {name}. Sit comfortably and let your shoulders soften.',
      'Take a slow breath in through your nose… and let it go through your mouth.',
      'Feel the morning light in your body. Notice the warmth in your chest.',
      'Ask yourself gently: how do I want to feel today?',
      'Choose one word for today. Let it settle into your heart.',
      'Picture yourself moving through the day carrying that word.',
      'See one moment today going beautifully. Notice the details.',
      'Breathe in possibility. Breathe out hesitation.',
      'Say silently: I am ready for this day, and this day is ready for me.',
      'Open your eyes when you are ready. Your intention goes with you.',
    ],
  },
  {
    id: 'morning-energy',
    title: 'Golden Energy Breath',
    description: 'An energising breath practice to replace coffee jitters with calm focus.',
    category: 'morning',
    minutes: 8,
    bed: 'lofi-ambient',
    isFree: false,
    lines: [
      'Sit tall, as if a golden thread lifts the crown of your head.',
      'Breathe in for four counts… hold for two… breathe out for six.',
      'With each inhale, imagine golden light filling your lungs.',
      'With each exhale, let sleepiness drain out through your feet.',
      'Feel the light reach your arms, your hands, your fingertips.',
      'Let your breath become a little quicker and brighter now.',
      'Three energising breaths in through the nose, out through the mouth.',
      'Return to a natural rhythm. Notice how awake you feel.',
      'Set one priority for today. Just one.',
      'Imagine completing it with ease and pride.',
      'Thank your body for this energy.',
      'Carry this golden light into your morning.',
    ],
  },
  {
    id: 'morning-gratitude',
    title: 'Sunrise Gratitude',
    description: 'Prime your mind for joy by starting with appreciation.',
    category: 'morning',
    minutes: 10,
    bed: 'crystal-harp',
    isFree: false,
    lines: [
      'Settle in and let the day begin softly.',
      'Bring to mind one thing you are grateful for this morning.',
      'Notice where gratitude lives in your body. Let it expand.',
      'Now think of a person who has supported you. Silently thank them.',
      'Think of a challenge that helped you grow. Thank it too.',
      'Feel gratitude for the breath that moves through you without effort.',
      'Imagine this feeling as warm sunlight spreading through every cell.',
      'Let gratitude become your lens for the day ahead.',
      'Say: I notice the good, and the good multiplies.',
      'Rest in this warmth for a few more breaths.',
      'When you are ready, smile and begin your day.',
    ],
  },
  // Anxiety Reset
  {
    id: 'anxiety-box-breath',
    title: 'Box Breathing Reset',
    description: 'A three-minute anchor you can use anywhere when stress spikes.',
    category: 'anxiety',
    minutes: 4,
    bed: 'soft-rain',
    isFree: true,
    lines: [
      'You are safe right now. Let us slow everything down together.',
      'Breathe in for four… two… three… four.',
      'Hold gently for four.',
      'Breathe out for four… two… three… four.',
      'Hold empty for four. Then begin again.',
      'If your mind wanders, simply return to counting.',
      'Notice your heartbeat beginning to slow.',
      'Feel your feet on the ground. You are here, you are steady.',
      'One last cycle, slow and soft.',
      'Well done. You can return to this breath any time.',
    ],
  },
  {
    id: 'anxiety-grounding',
    title: '5-4-3-2-1 Grounding',
    description: 'Pull your attention out of worry and back into your senses.',
    category: 'anxiety',
    minutes: 7,
    bed: 'forest-dawn',
    isFree: false,
    lines: [
      'Let your breath be natural. Nothing to fix right now.',
      'Look around and name five things you can see.',
      'Now notice four things you can feel: your clothes, the chair, the air.',
      'Listen for three things you can hear, near and far.',
      'Notice two things you can smell, or simply the air itself.',
      'Notice one thing you can taste.',
      'You have arrived fully in this moment.',
      'Worries live in the future. Right now, you are okay.',
      'Place a hand on your heart. Feel it steady and strong.',
      'Say: I am here. I am safe. I can handle this.',
      'Take one more grounding breath before you go.',
    ],
  },
  {
    id: 'anxiety-release',
    title: 'Releasing Worry',
    description: 'Visualise your worries drifting away like leaves on a stream.',
    category: 'anxiety',
    minutes: 10,
    bed: 'singing-bowls',
    isFree: false,
    lines: [
      'Close your eyes and imagine sitting beside a gentle stream.',
      'Leaves float slowly past on the water.',
      'When a worry appears, place it on a leaf.',
      'Watch it float downstream, getting smaller and smaller.',
      'There is no need to solve it now. Just let it travel.',
      'Another thought comes. Place it on a leaf, too.',
      'Notice the space between thoughts. Rest there.',
      'The stream keeps flowing. You stay calm on the bank.',
      'Breathe out slowly, as if sighing into the water.',
      'You are not your thoughts. You are the one who notices them.',
      'Feel lighter, clearer, more spacious.',
      'Bring this stillness back with you as you open your eyes.',
    ],
  },
  // Deep Sleep
  {
    id: 'sleep-body-scan',
    title: 'Body Scan for Sleep',
    description: 'Relax from head to toe and let sleep arrive naturally.',
    category: 'sleep',
    minutes: 12,
    bed: 'deep-sleep',
    isFree: true,
    lines: [
      'Lie down and let the bed hold your full weight.',
      'Take three long, slow breaths. Let each one be heavier than the last.',
      'Bring your attention to your forehead. Let it smooth and soften.',
      'Relax your jaw. Let your tongue rest. Let your eyes sink back.',
      'Feel your shoulders melt down, away from your ears.',
      'Your arms grow heavy… your hands warm and still.',
      'Your chest rises and falls on its own. Nothing to do.',
      'Let your belly soften completely.',
      'Your hips and legs sink deeper into the bed.',
      'Feel warmth flowing down into your feet and toes.',
      'Your whole body is heavy, warm and at rest.',
      'If thoughts appear, let them drift by like clouds.',
      'You are safe. The day is complete.',
      'Let sleep come whenever it is ready. Goodnight, {name}.',
    ],
  },
  {
    id: 'sleep-night-sky',
    title: 'Under the Night Sky',
    description: 'A slow visualisation beneath a sky full of stars.',
    category: 'sleep',
    minutes: 15,
    bed: 'celestial-pads',
    isFree: false,
    lines: [
      'Imagine lying on soft grass on a warm summer night.',
      'Above you, a deep blue sky slowly fills with stars.',
      'With each breath, another star appears.',
      'The air is still and smells of summer.',
      'Feel the earth beneath you, supporting every part of you.',
      'Choose one bright star. Let your eyes rest on it.',
      'Breathe in its calm silver light.',
      'Breathe out the busy thoughts of the day.',
      'The sky grows wider, and you feel smaller and lighter.',
      'Everything you need to do can wait until morning.',
      'The stars keep watch while you rest.',
      'Your breath is slow… slower… and slower still.',
      'Drift now, carried by the quiet night.',
    ],
  },
  {
    id: 'sleep-affirmations',
    title: 'Sleep Affirmations',
    description: 'Gentle affirmations that sink in as you fall asleep.',
    category: 'sleep',
    minutes: 20,
    bed: 'night-crickets',
    isFree: false,
    lines: [
      'Get comfortable and let your eyes close.',
      'I release today with gratitude.',
      'I did my best, and my best is enough.',
      'My body knows how to rest deeply.',
      'I am safe, I am loved, I am at peace.',
      'Every breath carries me deeper into calm.',
      'I let go of what I cannot control.',
      'My mind becomes quiet and still.',
      'I deserve this rest.',
      'Tomorrow I wake up renewed and inspired.',
      'Good things are coming to me.',
      'I sink into sleep easily and peacefully.',
      'Rest now. Everything is well.',
    ],
  },
  // Wealth Mindset
  {
    id: 'wealth-abundance-flow',
    title: 'Abundance Flow',
    description: 'Shift from scarcity to the feeling of overflowing abundance.',
    category: 'wealth',
    minutes: 8,
    bed: 'freq-528',
    isFree: false,
    lines: [
      'Sit comfortably and breathe into the feeling of having enough.',
      'Picture a golden river flowing toward you.',
      'This river is abundance: money, ideas, people and opportunities.',
      'Notice any tension when you imagine receiving. Breathe into it.',
      'Say silently: I am open to receive.',
      'See the river filling your life with resources and ease.',
      'Imagine using this abundance to create good for others.',
      'Feel generosity and wealth as one energy.',
      'Say: Money flows to me easily and I use it wisely.',
      'Carry this sense of plenty into your day.',
    ],
  },
  {
    id: 'wealth-future-self',
    title: 'Meet Your Future Self',
    description: 'Visualise the abundant life you are already becoming.',
    category: 'wealth',
    minutes: 12,
    bed: 'theta-binaural',
    isFree: false,
    lines: [
      'Close your eyes and imagine a door in front of you.',
      'Behind it is your life, one year from now.',
      'Open the door and step inside.',
      'Look around your home. Notice the details you love.',
      'Your future self walks toward you, calm and confident.',
      'Notice how they dress, how they move, how they smile.',
      'Ask them: what did you do to get here?',
      'Listen to the answer. Trust whatever comes.',
      'Ask them: what should I let go of?',
      'They hand you a small gift. Notice what it is.',
      'Thank them and step back through the door.',
      'You are already becoming them. Take one step today.',
    ],
  },
  {
    id: 'wealth-money-gratitude',
    title: 'Money Gratitude',
    description: 'Heal your relationship with money through appreciation.',
    category: 'wealth',
    minutes: 6,
    bed: 'freq-639',
    isFree: false,
    lines: [
      'Breathe slowly and bring your attention to your heart.',
      'Remember a time money arrived when you needed it.',
      'Feel the relief and gratitude of that moment.',
      'Think of something you own that you truly love.',
      'Silently thank the money that made it possible.',
      'Notice how money supports your food, home and comfort.',
      'Say: I am grateful for the money I have.',
      'Say: I welcome more with an open heart.',
      'Smile, and let this gratitude stay with you.',
    ],
  },
];

export const MEDITATIONS: Meditation[] = defs.map((d) => {
  const durationSec = d.minutes * 60;
  return {
    id: d.id,
    title: d.title,
    description: d.description,
    category: d.category,
    durationSec,
    bedSoundscapeId: d.bed,
    cues: timeline(durationSec, d.lines),
    isFree: d.isFree,
  };
});

export function getMeditation(id: string): Meditation | undefined {
  return MEDITATIONS.find((m) => m.id === id);
}

export function meditationsIn(category: MeditationCategoryId): Meditation[] {
  return MEDITATIONS.filter((m) => m.category === category);
}

/** The cue visible at `positionSec` (the latest cue whose start time has passed). */
export function cueAt(meditation: Meditation, positionSec: number): MeditationCue | null {
  let current: MeditationCue | null = null;
  for (const cue of meditation.cues) {
    if (cue.at <= positionSec) current = cue;
    else break;
  }
  return current;
}
