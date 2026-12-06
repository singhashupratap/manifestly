import { useState } from 'react';
import { router } from 'expo-router';
import { OnboardingShell } from '@/components/onboarding/OnboardingShell';
import { AppText, Button, PressableScale, TextField } from '@/components/ui';
import { HIT_SLOP, fontFamilies } from '@/constants/theme';
import { useUserStore } from '@/store/useUserStore';

/** Onboarding step 1 — first name, used for greetings and personalised affirmations. */
export default function NameStep() {
  const saved = useUserStore((s) => s.profile.firstName);
  const setFirstName = useUserStore((s) => s.setFirstName);
  const [name, setName] = useState(saved);
  const trimmed = name.trim();

  const next = () => {
    setFirstName(trimmed);
    router.push('/goals');
  };

  return (
    <OnboardingShell
      step={1}
      title="What should we call you?"
      subtitle="Your name makes every affirmation feel like it was written just for you."
      headerRight={
        <PressableScale onPress={() => { setFirstName(''); router.push('/goals'); }} hitSlop={HIT_SLOP} hapticStyle="selection" accessibilityRole="button">
          <AppText variant="label" tone="muted">
            Skip
          </AppText>
        </PressableScale>
      }
      footer={<Button title="Continue" onPress={next} disabled={trimmed.length === 0} />}
    >
      <TextField
        large
        value={name}
        onChangeText={setName}
        placeholder="First name"
        autoFocus
        autoCapitalize="words"
        autoComplete="given-name"
        textContentType="givenName"
        returnKeyType="next"
        maxLength={40}
        onSubmitEditing={() => trimmed && next()}
        accessibilityLabel="First name"
      />
      {trimmed ? (
        <AppText variant="body" tone="muted" style={{ marginTop: 16, fontFamily: fontFamilies.serifItalic }}>
          “I am worthy of good things, {trimmed}, starting now.”
        </AppText>
      ) : null}
    </OnboardingShell>
  );
}
