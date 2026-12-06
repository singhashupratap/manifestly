import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { AppText, BottomSheet, Button, IconButton, SegmentedControl, TextField } from '@/components/ui';
import { spacing } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';

const MINUTE_STEP = 5;
const pad = (n: number) => String(n).padStart(2, '0');

export interface TimeValue {
  hour: number;
  minute: number;
  label: string;
}

/** Dependency-free time picker: hour / minute steppers with AM-PM, plus an optional label. */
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
  const { colors } = useAppTheme();
  const [hour, setHour] = useState(initial.hour);
  const [minute, setMinute] = useState(initial.minute);
  const [label, setLabel] = useState(initial.label);

  useEffect(() => {
    if (!visible) return;
    setHour(initial.hour);
    setMinute(initial.minute - (initial.minute % MINUTE_STEP));
    setLabel(initial.label);
  }, [visible, initial.hour, initial.minute, initial.label]);

  const period: 'am' | 'pm' = hour >= 12 ? 'pm' : 'am';
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  const stepHour = (d: number) => setHour((h) => (h + d + 24) % 24);
  const stepMinute = (d: number) => setMinute((m) => (m + d * MINUTE_STEP + 60) % 60);
  const setPeriod = (p: 'am' | 'pm') => setHour((h) => (p === 'am' ? h % 12 : (h % 12) + 12));

  const column = (value: string, onStep: (d: number) => void, name: string) => (
    <View style={styles.column}>
      <IconButton icon={<ChevronUp size={24} color={colors.text} />} onPress={() => onStep(1)} accessibilityLabel={`Increase ${name}`} />
      <AppText variant="display" accessibilityLabel={`${name} ${value}`}>
        {value}
      </AppText>
      <IconButton icon={<ChevronDown size={24} color={colors.text} />} onPress={() => onStep(-1)} accessibilityLabel={`Decrease ${name}`} />
    </View>
  );

  return (
    <BottomSheet visible={visible} onClose={onClose} title={title}>
      <View style={styles.body}>
        <View style={styles.row}>
          {column(String(hour12), stepHour, 'hour')}
          <AppText variant="display" tone="muted">
            :
          </AppText>
          {column(pad(minute), stepMinute, 'minute')}
        </View>
        <SegmentedControl
          options={[
            { value: 'am', label: 'AM' },
            { value: 'pm', label: 'PM' },
          ]}
          value={period}
          onChange={setPeriod}
        />
        <TextField label="Label" value={label} onChangeText={setLabel} maxLength={24} placeholder="Reminder" />
        <Button title="Save" onPress={() => onSubmit({ hour, minute, label: label.trim() || 'Reminder' })} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
  column: { alignItems: 'center', gap: spacing.xs, minWidth: 72 },
});
