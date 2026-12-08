import { useEffect, useState } from 'react';
import { Alert, Linking, StyleSheet, Switch, View } from 'react-native';
import { BellOff, BellRing, Crown, Plus, Trash2 } from 'lucide-react-native';
import { AppText, Button, IconButton, PressableScale } from '@/components/ui';
import { spacing } from '@/constants/theme';
import { canAddReminder, hasPro } from '@/features/gating';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useEntitlement } from '@/hooks/useEntitlement';
import { useGate } from '@/hooks/useGate';
import { formatTime } from '@/lib/dates';
import { haptic } from '@/services/haptics';
import { deliverableReminders, getNotificationPermission, requestNotificationPermission, syncNudges, syncReminders } from '@/services/notifications';
import { useUserStore } from '@/store/useUserStore';
import type { Reminder } from '@/types';
import { TimePickerSheet, type TimeValue } from './TimePickerSheet';

/** Suggested time for a new reminder: the first of these not already in the schedule. */
const NEW_REMINDER_IDEAS: TimeValue[] = [
  { hour: 11, minute: 11, label: '11:11 Make a wish ✨' },
  { hour: 23, minute: 11, label: '11:11 Night intention 🌙' },
  { hour: 15, minute: 33, label: '3:33 Gratitude pause 🙏' },
  { hour: 7, minute: 0, label: 'Rise & shine affirmation ☀️' },
];

/** Daily affirmation reminder schedule. Free delivers the earliest one; Pro delivers all. */
export function ReminderSettings() {
  const { colors } = useAppTheme();
  const { tier } = useEntitlement();
  const guard = useGate();
  const reminders = useUserStore((s) => s.reminders);
  const permission = useUserStore((s) => s.notificationPermission);
  const nudgesOn = useUserStore((s) => s.preferences.missedDayNudges !== false);
  const [editing, setEditing] = useState<Reminder | 'new' | null>(null);

  useEffect(() => {
    void getNotificationPermission();
  }, []);

  const newReminder = NEW_REMINDER_IDEAS.find((t) => !reminders.some((r) => r.hour === t.hour && r.minute === t.minute)) ?? NEW_REMINDER_IDEAS[0];
  const delivered = new Set(deliverableReminders(reminders, tier).map((r) => r.id));
  const activeCount = reminders.filter((r) => r.enabled).length;

  const toggle = (r: Reminder, enabled: boolean) => {
    if (!guard(useUserStore.getState().updateReminder(r.id, { enabled }))) return;
    void syncReminders();
  };

  const add = () => {
    if (!guard(canAddReminder(tier, activeCount))) return;
    setEditing('new');
  };

  const remove = (r: Reminder) =>
    Alert.alert('Remove reminder?', `${r.label} at ${formatTime(r.hour, r.minute)}`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          useUserStore.getState().removeReminder(r.id);
          void syncReminders();
        },
      },
    ]);

  const submit = async (v: TimeValue) => {
    if (editing === 'new') {
      if (!guard(useUserStore.getState().addReminder(v))) return;
    } else if (editing) {
      useUserStore.getState().updateReminder(editing.id, v);
    }
    setEditing(null);
    haptic.success();
    if (permission !== 'granted') await requestNotificationPermission();
    await syncReminders();
  };

  return (
    <View style={styles.wrap}>
      {permission === 'denied' ? (
        <PressableScale onPress={() => Linking.openSettings()} accessibilityRole="button" style={[styles.banner, { backgroundColor: colors.primarySoft }]}>
          <BellOff size={18} color={colors.primary} />
          <AppText variant="caption" style={styles.flex}>
            Notifications are off. Tap to enable them in Settings so your affirmations can reach you.
          </AppText>
        </PressableScale>
      ) : permission === 'undetermined' && reminders.length > 0 ? (
        <Button
          title="Turn on reminders"
          variant="secondary"
          size="md"
          icon={<BellRing size={18} color={colors.primary} />}
          onPress={async () => {
            await requestNotificationPermission();
            await syncReminders();
          }}
        />
      ) : null}

      {reminders.length === 0 ? (
        <AppText variant="caption" tone="muted" align="center">
          No reminders yet. Try 11:11 AM to make a wish and 11:11 PM to set tomorrow's intention.
        </AppText>
      ) : null}

      {reminders.map((r) => {
        const paused = r.enabled && !delivered.has(r.id);
        return (
          <View key={r.id} style={[styles.row, { borderColor: colors.border }]}>
            <PressableScale onPress={() => setEditing(r)} style={styles.flex} hapticStyle="selection" accessibilityLabel={`${r.label}, ${formatTime(r.hour, r.minute)}. Edit time`}>
              <AppText variant="heading" color={r.enabled ? colors.text : colors.textSubtle}>
                {formatTime(r.hour, r.minute)}
              </AppText>
              <View style={styles.labelRow}>
                <AppText variant="caption" tone="muted">
                  {r.label}
                </AppText>
                {paused ? (
                  <View style={styles.paused}>
                    <Crown size={12} color={colors.gold} />
                    <AppText variant="caption" color={colors.gold}>
                      Paused on Free
                    </AppText>
                  </View>
                ) : null}
              </View>
            </PressableScale>
            <IconButton icon={<Trash2 size={18} color={colors.textMuted} />} variant="plain" onPress={() => remove(r)} accessibilityLabel={`Remove ${r.label} reminder`} />
            <Switch value={r.enabled} onValueChange={(v) => toggle(r, v)} trackColor={{ true: colors.primary, false: colors.border }} accessibilityLabel={`${r.label} reminder`} />
          </View>
        );
      })}

      <Button
        title="Add reminder"
        variant="ghost"
        size="md"
        icon={canAddReminder(tier, activeCount).allowed ? <Plus size={18} color={colors.primary} /> : <Crown size={18} color={colors.gold} />}
        onPress={add}
      />
      {!hasPro(tier) ? (
        <AppText variant="caption" tone="muted" align="center">
          Free includes 1 daily reminder. Pro delivers your whole schedule.
        </AppText>
      ) : null}

      <View style={[styles.row, styles.nudgeRow, { borderColor: colors.border }]}>
        <View style={styles.flex}>
          <AppText variant="label">Missed-day nudges</AppText>
          <AppText variant="caption" tone="muted">
            A gentle reminder if you skip a day, and before your streak ends.
          </AppText>
        </View>
        <Switch
          value={nudgesOn}
          onValueChange={(v) => {
            haptic.selection();
            useUserStore.getState().setMissedDayNudges(v);
            void syncNudges();
          }}
          trackColor={{ true: colors.primary, false: colors.border }}
          accessibilityLabel="Missed-day nudges"
        />
      </View>

      <TimePickerSheet
        visible={editing !== null}
        title={editing === 'new' ? 'New reminder' : 'Edit reminder'}
        initial={editing && editing !== 'new' ? { hour: editing.hour, minute: editing.minute, label: editing.label } : newReminder}
        onClose={() => setEditing(null)}
        onSubmit={submit}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  flex: { flex: 1 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  paused: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  nudgeRow: { borderBottomWidth: 0, borderTopWidth: StyleSheet.hairlineWidth, marginTop: spacing.xs },
});
