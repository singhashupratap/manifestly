import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Moon, Sun, Sunrise } from 'lucide-react-native';
import { OnboardingShell } from '@/components/onboarding/OnboardingShell';
import { AppText, Button, Chip, GlassCard } from '@/components/ui';
import { spacing } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';
import { formatTime } from '@/lib/dates';
import { requestNotificationPermission, syncReminders } from '@/services/notifications';
import { REMINDER_PRESETS, useUserStore } from '@/store/useUserStore';

type Slot = keyof typeof REMINDER_PRESETS;
const SLOTS: { slot: Slot; Icon: typeof Sun }[] = [
  { slot: 'morning', Icon: Sunrise },
  { slot: 'midday', Icon: Sun },
  { slot: 'night', Icon: Moon },
];

/** Onboarding step 3 — reminder schedule + notification permission. */
export default function RemindersStep() {
  const { colors } = useAppTheme();
  const existing = useUserStore((s) => s.reminders);
  const setReminderSlots = useUserStore((s) => s.setReminderSlots);
  const [selected, setSelected] = useState<Slot[]>(() => {
    const fromStore = existing.map((r) => r.slot).filter((s): s is Slot => s !== 'custom');
    return fromStore.length > 0 ? fromStore : ['morning', 'night'];
  });
  const [busy, setBusy] = useState(false);

  const toggle = (slot: Slot) =>
    setSelected((cur) => (cur.includes(slot) ? cur.filter((s) => s !== slot) : [...cur, slot]));

  const enable = async () => {
    setBusy(true);
    try {
      const ordered = SLOTS.map((s) => s.slot).filter((s) => selected.includes(s));
      setReminderSlots(ordered);
      await requestNotificationPermission();
      await syncReminders();
    } finally {
      setBusy(false);
      router.push('/theme');
    }
  };

  const skip = () => {
    setReminderSlots([]);
    router.push('/theme');
  };

  return (
    <OnboardingShell
      step={4}
      title="When should we remind you?"
      subtitle="A gentle affirmation at the right moment keeps your ritual alive. 11:11 is a favourite moment to make a wish."
      footer={
        <>
          <Button title="Turn On Reminders" onPress={enable} loading={busy} disabled={selected.length === 0} />
          <Button title="Not now" variant="ghost" size="md" onPress={skip} />
        </>
      }
    >
      <View style={styles.list}>
        {SLOTS.map(({ slot, Icon }) => {
          const preset = REMINDER_PRESETS[slot];
          return (
            <Chip
              key={slot}
              large
              label={preset.label}
              selected={selected.includes(slot)}
              onPress={() => toggle(slot)}
              trailing={
                <View style={styles.time}>
                  <Icon size={16} color={colors.textMuted} />
                  <AppText variant="caption" tone="muted">
                    {formatTime(preset.hour, preset.minute)}
                  </AppText>
                </View>
              }
            />
          );
        })}
      </View>
      <GlassCard style={styles.note}>
        <AppText variant="caption" tone="muted">
          The free plan delivers 1 reminder a day (your earliest). Pro unlocks your full schedule and custom times. You
          can change any time, to any minute, in Profile.
        </AppText>
      </GlassCard>
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  time: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  note: { marginTop: spacing.lg },
});
