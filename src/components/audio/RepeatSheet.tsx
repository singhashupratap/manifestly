import { StyleSheet, View } from 'react-native';
import { Crown } from 'lucide-react-native';
import { AppText, BottomSheet, Chip } from '@/components/ui';
import { spacing } from '@/constants/theme';
import { canRepeatRecording } from '@/features/gating';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { PlanTier, VoiceRecording } from '@/types';
import { repeatLabel } from './RecordingRow';

/** Repeat counts people use for manifestation (3-6-9 method, 11, 21, a 108 mala) and endless. */
export const REPEAT_OPTIONS = [1, 3, 9, 11, 21, 33, 108, 0] as const;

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
  return (
    <BottomSheet
      visible={recording !== null}
      onClose={onClose}
      title="Repeat this recording"
      subtitle="How many times should it play in a row when you tap it?"
    >
      <View style={styles.chips}>
        {REPEAT_OPTIONS.map((n) => (
          <Chip
            key={n}
            large
            label={n === 0 ? '∞ Endless' : repeatLabel(n)}
            selected={current === n}
            onPress={() => onChoose(n)}
            trailing={canRepeatRecording(tier, n).allowed ? undefined : <Crown size={14} color={colors.gold} />}
          />
        ))}
      </View>
      <AppText variant="caption" tone="muted" style={styles.note}>
        Tip: 11 or 21 times before sleep lets your own words sink in. Background music keeps playing under your voice.
      </AppText>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  note: { marginTop: spacing.md },
});
