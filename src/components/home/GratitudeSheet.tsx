import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { AppText, BottomSheet, Button, Chip, TextField } from '@/components/ui';
import { spacing } from '@/constants/theme';
import { GRATITUDE_PROMPTS } from '@/data/goals';
import { useAppTheme } from '@/hooks/useAppTheme';
import { daySeed, toDayKey } from '@/lib/dates';
import { useJournalStore } from '@/store/useJournalStore';

const SECONDS = 60;

/** Tap-to-fill gratitude ideas; four are shown each day. */
const IDEAS: { emoji: string; text: string }[] = [
  { emoji: '👨‍👩‍👧', text: 'my family' },
  { emoji: '🌿', text: 'my health' },
  { emoji: '🏡', text: 'a safe home' },
  { emoji: '🤝', text: 'a good friend' },
  { emoji: '🍲', text: 'a warm meal' },
  { emoji: '☀️', text: 'this new day' },
  { emoji: '💼', text: 'my work' },
  { emoji: '🙏', text: 'a lesson I learned' },
];

/** Ritual step 3: a guided one-minute gratitude practice that saves into today's journal. */
export function GratitudeSheet({ visible, onClose, onComplete }: { visible: boolean; onClose: () => void; onComplete: () => void }) {
  const { colors } = useAppTheme();
  const today = toDayKey();
  const existing = useJournalStore((s) => s.entries[today]?.gratitude ?? '');
  const [text, setText] = useState('');
  const [remaining, setRemaining] = useState(SECONDS);
  const progress = useSharedValue(0);
  const prompt = GRATITUDE_PROMPTS[daySeed(today) % GRATITUDE_PROMPTS.length];
  const ideas = Array.from({ length: 4 }, (_, i) => IDEAS[(daySeed(today) + i * 3) % IDEAS.length]);
  const addIdea = (idea: string) => {
    const cur = text.trim();
    if (cur.toLowerCase().includes(idea)) return;
    setText(cur ? `${cur.replace(/[.\s]+$/, '')}, ${idea}` : `I am grateful for ${idea}`);
  };

  useEffect(() => {
    if (!visible) return;
    setText('');
    setRemaining(SECONDS);
    progress.value = 0;
    progress.value = withTiming(1, { duration: SECONDS * 1000, easing: Easing.linear });
    const started = Date.now();
    const t = setInterval(() => {
      const left = Math.max(0, SECONDS - Math.floor((Date.now() - started) / 1000));
      setRemaining(left);
      if (left === 0) clearInterval(t);
    }, 500);
    return () => clearInterval(t);
  }, [visible, progress]);

  const barStyle = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

  const save = () => {
    const line = text.trim();
    if (!line) return;
    const gratitude = existing.trim() ? `${existing.trim()}\n${line}` : line;
    useJournalStore.getState().upsertEntry(today, { gratitude });
    onComplete();
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="One minute of gratitude" subtitle={prompt}>
      <View style={styles.timer}>
        <View style={[styles.track, { backgroundColor: colors.border }]}>
          <Animated.View style={[styles.fill, { backgroundColor: colors.gold }, barStyle]} />
        </View>
        <AppText variant="caption" tone="muted" accessibilityLiveRegion="polite">
          {remaining > 0 ? `${remaining}s — breathe, and let the feeling grow` : 'Take your time to write it down'}
        </AppText>
      </View>
      <TextField
        value={text}
        onChangeText={setText}
        placeholder="I am grateful for…"
        multiline
        maxLength={300}
        style={styles.input}
        accessibilityLabel="What are you grateful for?"
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.ideas} keyboardShouldPersistTaps="handled">
        {ideas.map((i) => (
          <Chip key={i.text} emoji={i.emoji} label={i.text} selected={text.toLowerCase().includes(i.text)} onPress={() => addIdea(i.text)} />
        ))}
      </ScrollView>
      <Button title="Save to Journal" onPress={save} disabled={!text.trim()} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  timer: { gap: spacing.xs },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  ideas: { gap: spacing.xs },
  input: { minHeight: 110, paddingTop: spacing.md, textAlignVertical: 'top' },
});
