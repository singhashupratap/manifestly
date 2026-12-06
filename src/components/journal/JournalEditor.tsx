import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { AppText, Button, GlassCard, TextField } from '@/components/ui';
import { spacing } from '@/constants/theme';
import { JOURNAL_PROMPTS } from '@/data/goals';
import { useAppTheme } from '@/hooks/useAppTheme';
import { haptic } from '@/services/haptics';
import { useJournalStore } from '@/store/useJournalStore';
import { useProgressStore } from '@/store/useProgressStore';

type Field = keyof typeof JOURNAL_PROMPTS;
const FIELDS: Field[] = ['gratitude', 'manifesting', 'reflection'];
const EMPTY: Record<Field, string> = { gratitude: '', manifesting: '', reflection: '' };

/** Quick three-prompt journal for one day. */
export function JournalEditor({ day, today }: { day: string; today: string }) {
  const { colors } = useAppTheme();
  const entry = useJournalStore((s) => s.entries[day]);
  const [draft, setDraft] = useState<Record<Field, string>>(EMPTY);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  useEffect(() => {
    setDraft(entry ? { gratitude: entry.gratitude, manifesting: entry.manifesting, reflection: entry.reflection } : EMPTY);
    setSavedAt(null);
    // Reload only when switching days, so typing isn't overwritten by our own saves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day]);

  const dirty = FIELDS.some((f) => draft[f] !== (entry?.[f] ?? ''));
  const label =
    day === today ? 'Today' : new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

  const save = () => {
    useJournalStore.getState().upsertEntry(day, draft);
    if (day === today && draft.gratitude.trim()) useProgressStore.getState().completeRitualStep('gratitude');
    haptic.success();
    setSavedAt(Date.now());
  };

  return (
    <GlassCard>
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <AppText variant="heading">{label}</AppText>
          {savedAt && !dirty ? (
            <View style={styles.saved}>
              <Check size={14} color={colors.success} />
              <AppText variant="caption" color={colors.success}>
                Saved
              </AppText>
            </View>
          ) : null}
        </View>
        {FIELDS.map((f) => (
          <TextField
            key={f}
            label={JOURNAL_PROMPTS[f]}
            value={draft[f]}
            onChangeText={(v) => setDraft((d) => ({ ...d, [f]: v }))}
            multiline
            maxLength={500}
            placeholder="Write freely…"
            style={styles.input}
          />
        ))}
        <Button title="Save entry" onPress={save} disabled={!dirty} />
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.md },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  saved: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  input: { minHeight: 72, textAlignVertical: 'top' },
});
