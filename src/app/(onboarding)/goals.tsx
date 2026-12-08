import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { OnboardingShell } from '@/components/onboarding/OnboardingShell';
import { AppText, Button, Chip, TextField } from '@/components/ui';
import { spacing } from '@/constants/theme';
import { GOALS } from '@/data/goals';
import { useUserStore } from '@/store/useUserStore';
import type { GoalId } from '@/types';

/** Onboarding step 2 — manifestation goals (multi-select). */
export default function GoalsStep() {
  const saved = useUserStore((s) => s.profile.goals);
  const setGoals = useUserStore((s) => s.setGoals);
  const savedOther = useUserStore((s) => s.profile.otherGoal ?? '');
  const [selected, setSelected] = useState<GoalId[]>(saved);
  const [otherOn, setOtherOn] = useState(savedOther.length > 0);
  const [other, setOther] = useState(savedOther);
  const otherText = otherOn ? other.trim() : '';
  const count = selected.length + (otherText ? 1 : 0);

  const toggle = (id: GoalId) =>
    setSelected((cur) => (cur.includes(id) ? cur.filter((g) => g !== id) : [...cur, id]));

  return (
    <OnboardingShell
      step={2}
      title="What are you manifesting?"
      subtitle="Choose everything that resonates. We'll shape your affirmations and meditations around it."
      footer={
        <>
          <AppText variant="caption" tone="subtle" align="center">
            {count === 0 ? (otherOn ? 'Tell us in a few words' : 'Select at least one goal') : `${count} selected`}
          </AppText>
          <Button
            title="Continue"
            disabled={count === 0}
            onPress={() => {
              setGoals(selected, otherText);
              router.push('/wish');
            }}
          />
        </>
      }
    >
      <View style={styles.list}>
        {GOALS.map((g) => (
          <Chip key={g.id} large emoji={g.emoji} label={g.title} selected={selected.includes(g.id)} onPress={() => toggle(g.id)} />
        ))}
        <Chip large emoji="✏️" label="Something else" selected={otherOn} onPress={() => setOtherOn((v) => !v)} />
        {otherOn ? (
          <TextField
            value={other}
            onChangeText={setOther}
            placeholder="e.g. A baby, passing my exam, a new car"
            maxLength={60}
            autoFocus={!savedOther}
            returnKeyType="done"
            accessibilityLabel="What else are you manifesting?"
          />
        ) : null}
      </View>
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({ list: { gap: spacing.sm } });
