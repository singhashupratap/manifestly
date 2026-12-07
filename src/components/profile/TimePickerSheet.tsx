import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { AppText, BottomSheet, Button, Chip, PressableScale, SegmentedControl, TextField } from '@/components/ui';
import { fontFamilies, radii, spacing } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';
import { formatTime } from '@/lib/dates';
import { REMINDER_LABEL_IDEAS } from '@/store/useUserStore';

const pad = (n: number) => String(n).padStart(2, '0');
const LABEL_MAX = 40;

/** Popular manifesting moments, one tap away. */
const QUICK_TIMES: { hour: number; minute: number }[] = [
  { hour: 6, minute: 0 },
  { hour: 11, minute: 11 },
  { hour: 12, minute: 12 },
  { hour: 15, minute: 33 },
  { hour: 21, minute: 0 },
  { hour: 22, minute: 22 },
  { hour: 23, minute: 11 },
];

export interface TimeValue {
  hour: number;
  minute: number;
  label: string;
}

/**
 * Time picker for reminders: any minute of the day. Type the hour and minute, or use the
 * arrows (hold to move fast), or tap a popular time. Plus a name with ready-made ideas.
 */
export function TimePickerSheet({
  visible,
  title,
  initial,
  onClose,
  onSubmit,
}: {
  visible: boolean;
  title: string;
  initial: TimeValue;
  onClose: () => void;
  onSubmit: (value: TimeValue) => void;
}) {
  const [hour, setHour] = useState(initial.hour);
  const [minute, setMinute] = useState(initial.minute);
  const [label, setLabel] = useState(initial.label);

  useEffect(() => {
    if (!visible) return;
    setHour(initial.hour);
    setMinute(initial.minute);
    setLabel(initial.label);
  }, [visible, initial.hour, initial.minute, initial.label]);

  const period: 'am' | 'pm' = hour >= 12 ? 'pm' : 'am';
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  const setPeriod = (p: 'am' | 'pm') => setHour((h) => (p === 'am' ? h % 12 : (h % 12) + 12));
  const stepHour = (d: number) => setHour((h) => (h + d + 24) % 24);
  const stepMinute = (d: number) => setMinute((m) => (m + d + 60) % 60);
  const setHour12 = (h12: number) => setHour((h) => (h12 % 12) + (h >= 12 ? 12 : 0));

  return (
    <BottomSheet visible={visible} onClose={onClose} title={title}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.row}>
          <NumberColumn name="hour" value={hour12} min={1} max={12} display={String(hour12)} onStep={stepHour} onType={setHour12} />
          <AppText variant="display" tone="muted">
            :
          </AppText>
          <NumberColumn name="minute" value={minute} min={0} max={59} display={pad(minute)} onStep={stepMinute} onType={setMinute} />
        </View>
        <SegmentedControl
          options={[
            { value: 'am', label: 'AM' },
            { value: 'pm', label: 'PM' },
          ]}
          value={period}
          onChange={setPeriod}
        />

        <View style={styles.section}>
          <AppText variant="label" tone="muted">
            Popular times
          </AppText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
            {QUICK_TIMES.map((t) => (
              <Chip
                key={`${t.hour}:${t.minute}`}
                label={formatTime(t.hour, t.minute)}
                selected={t.hour === hour && t.minute === minute}
                onPress={() => {
                  setHour(t.hour);
                  setMinute(t.minute);
                }}
              />
            ))}
          </ScrollView>
        </View>

        <View style={styles.section}>
          <TextField label="Reminder name" value={label} onChangeText={setLabel} maxLength={LABEL_MAX} placeholder="e.g. Make a wish ✨" />
          <View style={styles.wrapChips}>
            {REMINDER_LABEL_IDEAS.map((idea) => (
              <Chip key={idea} label={idea} selected={label === idea} onPress={() => setLabel(idea)} />
            ))}
          </View>
        </View>

        <Button title={`Save · ${formatTime(hour, minute)}`} onPress={() => onSubmit({ hour, minute, label: label.trim() || 'Affirmation time ✨' })} />
      </ScrollView>
    </BottomSheet>
  );
}

/** One number with up/down arrows (hold to repeat) that can also be typed directly. */
function NumberColumn({
  name,
  value,
  min,
  max,
  display,
  onStep,
  onType,
}: {
  name: string;
  value: number;
  min: number;
  max: number;
  display: string;
  onStep: (delta: number) => void;
  onType: (value: number) => void;
}) {
  const { colors } = useAppTheme();
  const [draft, setDraft] = useState<string | null>(null);

  const commit = () => {
    if (draft === null) return;
    const n = Number.parseInt(draft, 10);
    if (Number.isFinite(n) && n >= min && n <= max) onType(n);
    setDraft(null);
  };

  return (
    <View style={styles.column}>
      <RepeatButton onStep={() => onStep(1)} label={`Increase ${name}`}>
        <ChevronUp size={26} color={colors.text} />
      </RepeatButton>
      <TextInput
        value={draft ?? display}
        onFocus={() => setDraft('')}
        onChangeText={(t) => {
          const digits = t.replace(/\D/g, '').slice(0, 2);
          setDraft(digits);
          // Two digits typed: apply right away.
          if (digits.length === 2) {
            const n = Number.parseInt(digits, 10);
            if (n >= min && n <= max) onType(n);
          }
        }}
        onBlur={commit}
        onSubmitEditing={commit}
        keyboardType="number-pad"
        returnKeyType="done"
        maxLength={2}
        selectTextOnFocus
        accessibilityLabel={`${name}, ${value}. Type a new ${name}`}
        placeholder={display}
        placeholderTextColor={colors.textSubtle}
        style={[styles.number, { color: colors.text, backgroundColor: colors.backgroundAlt }]}
      />
      <RepeatButton onStep={() => onStep(-1)} label={`Decrease ${name}`}>
        <ChevronDown size={26} color={colors.text} />
      </RepeatButton>
    </View>
  );
}

/** Steps once on tap, and keeps stepping (faster and faster) while held. */
function RepeatButton({ onStep, label, children }: { onStep: () => void; label: string; children: React.ReactNode }) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const step = useRef(onStep);
  step.current = onStep;
  /** True once holding has started repeating, so the release doesn't add one more step. */
  const repeated = useRef(false);

  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  const start = () => {
    stop();
    repeated.current = false;
    let delay = 380;
    const tick = () => {
      repeated.current = true;
      step.current();
      delay = Math.max(60, delay * 0.8);
      timer.current = setTimeout(tick, delay);
    };
    timer.current = setTimeout(tick, delay);
  };
  useEffect(() => stop, []);

  return (
    <PressableScale onPress={() => (repeated.current ? undefined : onStep())} onPressIn={start} onPressOut={stop} hapticStyle="selection" accessibilityRole="button" accessibilityLabel={label} style={styles.arrow}>
      {children}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, marginHorizontal: -spacing.xl },
  body: { gap: spacing.lg, paddingHorizontal: spacing.xl, paddingBottom: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  column: { alignItems: 'center', gap: spacing.xxs },
  arrow: { width: 56, height: 40, alignItems: 'center', justifyContent: 'center' },
  number: {
    width: 92,
    height: 72,
    borderRadius: radii.lg,
    textAlign: 'center',
    fontFamily: fontFamilies.serifMedium,
    fontSize: 40,
  },
  section: { gap: spacing.sm },
  chipScroll: { marginHorizontal: -spacing.xl, flexGrow: 0 },
  chips: { gap: spacing.xs, paddingHorizontal: spacing.xl },
  wrapChips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
});
