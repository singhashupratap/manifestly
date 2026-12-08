import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import Animated, { FadeIn } from 'react-native-reanimated';
import { OnboardingShell } from '@/components/onboarding/OnboardingShell';
import { AppText, Button, Chip, PressableScale, TextField } from '@/components/ui';
import { HIT_SLOP, fontFamilies, radii, spacing } from '@/constants/theme';
import { WISH_IDEAS, WISH_MAX_LENGTH } from '@/data/goals';
import { useAppTheme } from '@/hooks/useAppTheme';
import { track } from '@/services/analytics';
import { useAffirmationStore } from '@/store/useAffirmationStore';
import { useUserStore } from '@/store/useUserStore';

/**
 * Onboarding step 3 — "Make a wish": one personal wish in the user's own words.
 * It is saved as their first custom affirmation (free plan includes one), and the
 * trial paywall shows how Pro turns it into a daily ritual.
 */
export default function WishStep() {
  const { colors } = useAppTheme();
  const saved = useUserStore((s) => s.profile.wish ?? '');
  const [wish, setWish] = useState(saved);
  const otherGoal = useUserStore((s) => s.profile.otherGoal ?? '');
  const trimmed = wish.trim();
  const fromIdea = WISH_IDEAS.some((i) => i.text === trimmed) || (!!otherGoal && trimmed === otherGoal);

  const next = (value: string) => {
    const { profile, setWish: saveWish } = useUserStore.getState();
    const affirmations = useAffirmationStore.getState();
    let affirmationId = profile.wishAffirmationId ?? null;
    const existing = affirmationId ? affirmations.custom.find((c) => c.id === affirmationId) : undefined;

    if (value) {
      if (existing) affirmations.updateCustom(existing.id, value);
      else affirmationId = affirmations.addCustom(value).item?.id ?? null;
    } else if (existing) {
      // Wish cleared on the way back: drop the affirmation it created.
      affirmations.removeCustom(existing.id);
      affirmationId = null;
    }
    saveWish(value, affirmationId);
    // Only how the wish was chosen, never its words.
    track('onboarding_wish', { source: !value ? 'skipped' : fromIdea ? 'idea' : 'typed', length: value.length });
    router.push('/reminders');
  };

  return (
    <OnboardingShell
      step={3}
      title="Make a wish 🌠"
      subtitle="What is one thing you want to call into your life? Write it as if it is already yours."
      headerRight={
        <PressableScale onPress={() => next('')} hitSlop={HIT_SLOP} hapticStyle="selection" accessibilityRole="button">
          <AppText variant="label" tone="muted">
            Skip
          </AppText>
        </PressableScale>
      }
      footer={<Button title="Continue" onPress={() => next(trimmed)} disabled={trimmed.length === 0} />}
    >
      <TextField
        large
        value={wish}
        onChangeText={setWish}
        placeholder="e.g. My dream car is mine"
        autoCapitalize="sentences"
        returnKeyType="done"
        maxLength={WISH_MAX_LENGTH}
        onSubmitEditing={() => trimmed && next(trimmed)}
        accessibilityLabel="Your wish"
      />

      <View style={styles.ideas}>
        <AppText variant="label" tone="muted">
          Need an idea? Tap one
        </AppText>
        <View style={styles.chips}>
          {otherGoal ? <Chip emoji="✏️" label={otherGoal} selected={trimmed === otherGoal} onPress={() => setWish(otherGoal)} /> : null}
          {WISH_IDEAS.map((i) => (
            <Chip key={i.text} emoji={i.emoji} label={i.text} selected={trimmed === i.text} onPress={() => setWish(i.text)} />
          ))}
        </View>
      </View>

      {trimmed ? (
        <Animated.View
          entering={FadeIn.duration(300)}
          style={[styles.preview, { backgroundColor: colors.goldSoft, borderColor: colors.gold }]}
        >
          <AppText variant="overline" tone="gold">
            🌠 Your wish, as a daily affirmation
          </AppText>
          <AppText style={styles.quote} align="center">
            “{trimmed}”
          </AppText>
          <AppText variant="caption" tone="muted" align="center">
            Thank you, Universe. It is done.
          </AppText>
        </Animated.View>
      ) : null}
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  ideas: { marginTop: spacing.lg, gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  preview: { marginTop: spacing.lg, padding: spacing.lg, borderRadius: radii.xl, borderWidth: 1, alignItems: 'center', gap: spacing.xs },
  quote: { fontFamily: fontFamilies.serifItalic, fontSize: 22, lineHeight: 30 },
});
