import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { OnboardingShell } from '@/components/onboarding/OnboardingShell';
import { AppText, Button, Chip } from '@/components/ui';
import { spacing } from '@/constants/theme';
import { GOALS } from '@/data/goals';
import { useUserStore } from '@/store/useUserStore';
import type { GoalId } from '@/types';

/** Onboarding step 2 — manifestation goals (multi-select). */
export default function GoalsStep() {
  const saved = useUserStore((s) => s.profile.goals);
  const setGoals = useUserStore((s) => s.setGoals);
  const [selected, setSelected] = useState<GoalId[]>(saved);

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
            {selected.length === 0 ? 'Select at least one goal' : `${selected.length} selected`}
          </AppText>
          <Button
            title="Continue"
            disabled={selected.length === 0}
            onPress={() => {
              setGoals(selected);
              router.push('/reminders');
            }}
          />
        </>
      }
    >
      <View style={styles.list}>
        {GOALS.map((g) => (
          <Chip key={g.id} large emoji={g.emoji} label={g.title} selected={selected.includes(g.id)} onPress={() => toggle(g.id)} />
        ))}
      </View>
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({ list: { gap: spacing.sm } });
