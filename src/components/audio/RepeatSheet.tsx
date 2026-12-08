import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Crown } from 'lucide-react-native';
import { AppText, BottomSheet, Button, Chip, TextField } from '@/components/ui';
import { spacing } from '@/constants/theme';
import { FREE_LIMITS, canRepeatRecording, hasPro } from '@/features/gating';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { PlanTier, VoiceRecording } from '@/types';
import { repeatLabel } from './RecordingRow';

/** Repeat counts people use for manifestation (3-6-9 method, 11, 21, a 108 mala). */
export const REPEAT_OPTIONS = [1, 3, 9, 11, 21, 33, 108] as const;
export const MAX_REPEAT = 999;

export interface RepeatSheetProps {
  recording: VoiceRecording | null;
  tier: PlanTier;
  onClose: () => void;
  /** Called with the chosen count; the caller gates and saves it. */
  onChoose: (repeat: number) => void;
}

export function RepeatSheet({ recording, tier, onClose, onChoose }: RepeatSheetProps) {
  const { colors } = useAppTheme();
  const current = recording?.repeat ?? 1;
  const isCustom = !(REPEAT_OPTIONS as readonly number[]).includes(current);
  const [customOpen, setCustomOpen] = useState(false);
  const [value, setValue] = useState('');

  useEffect(() => {
    if (recording) {
      setCustomOpen(false);
      setValue(isCustom && current > 0 ? String(current) : '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recording]);

  const n = parseInt(value.replace(/\D/g, ''), 10);
  const valid = Number.isFinite(n) && n >= 1 && n <= MAX_REPEAT;
  const needsPro = valid && !canRepeatRecording(tier, n).allowed;

  return (
    <BottomSheet
      visible={recording !== null}
      onClose={onClose}
      title="Repeat this recording"
      subtitle="How many times should it play in a row when you tap it?"
    >
      <View style={styles.chips}>
        {REPEAT_OPTIONS.map((opt) => (
          <Chip
            key={opt}
            large
            label={repeatLabel(opt)}
            selected={current === opt}
            onPress={() => onChoose(opt)}
            trailing={canRepeatRecording(tier, opt).allowed ? undefined : <Crown size={14} color={colors.gold} />}
          />
        ))}
        <Chip
          large
          emoji="✏️"
          label={isCustom && current > 0 ? `Custom · ${current}×` : 'Custom'}
          selected={customOpen || (isCustom && current > 0)}
          onPress={() => setCustomOpen(true)}
        />
      </View>

      {customOpen ? (
        <View style={styles.custom}>
          <TextField
            value={value}
            onChangeText={setValue}
            keyboardType="number-pad"
            placeholder="e.g. 7"
            maxLength={3}
            autoFocus
            accessibilityLabel="Custom repeat count"
          />
          <AppText variant="caption" tone={needsPro ? 'gold' : 'muted'}>
            {hasPro(tier)
              ? `Any number from 1 to ${MAX_REPEAT}.`
              : needsPro
                ? `👑 More than ${FREE_LIMITS.maxRecordingRepeat} is a Pro feature.`
                : `Free: up to ${FREE_LIMITS.maxRecordingRepeat} times. Pro: up to ${MAX_REPEAT}.`}
          </AppText>
          <Button
            title={needsPro ? `Repeat ${n}× with Pro` : valid ? `Repeat ${n}×` : 'Set repeat'}
            variant={needsPro ? 'gold' : 'primary'}
            disabled={!valid}
            onPress={() => onChoose(n)}
          />
        </View>
      ) : (
        <AppText variant="caption" tone="muted" style={styles.note}>
          Tip: 11 or 21 times before sleep lets your own words sink in. Background music keeps playing under your voice.
        </AppText>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  custom: { marginTop: spacing.md, gap: spacing.sm },
  note: { marginTop: spacing.md },
});
