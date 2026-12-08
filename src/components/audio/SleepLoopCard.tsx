import { StyleSheet, View } from 'react-native';
import { Crown, MoonStar, Repeat } from 'lucide-react-native';
import { AppText, Button, GlassCard, SegmentedControl } from '@/components/ui';
import { spacing } from '@/constants/theme';
import { SLEEP_TIMER_OPTIONS, type SleepTimerMinutes } from '@/data/soundscapes';
import { canUseSleepTimer } from '@/features/gating';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useEntitlement } from '@/hooks/useEntitlement';
import { useGate } from '@/hooks/useGate';
import { setSleepTimer } from '@/services/audioEngine';
import { useAudioLibraryStore } from '@/store/useAudioLibraryStore';

/** Sleep Loop Mode: plays every recording on repeat over the bed, with an optional sleep timer. */
export function SleepLoopCard({ onPlayLoop, recordingCount, bare = false }: { onPlayLoop: () => void; recordingCount: number; bare?: boolean }) {
  const { colors } = useAppTheme();
  const { tier } = useEntitlement();
  const guard = useGate();
  const minutes = useAudioLibraryStore((s) => s.sleepTimerMinutes);
  const timerLocked = !canUseSleepTimer(tier).allowed;

  const choose = (m: SleepTimerMinutes | null) => {
    const gate = useAudioLibraryStore.getState().setSleepTimer(m);
    if (!guard(gate)) return;
    setSleepTimer(m);
  };

  const Wrap = bare ? View : GlassCard;
  return (
    <Wrap style={bare ? styles.bare : undefined}>
      <View style={styles.header}>
        <MoonStar size={20} color={colors.primary} />
        <AppText variant="heading" style={styles.flex}>
          Sleep Loop Mode
        </AppText>
        {timerLocked ? <Crown size={16} color={colors.gold} /> : null}
      </View>
      <AppText variant="caption" tone="muted" style={styles.desc}>
        {recordingCount > 0
          ? 'Your affirmations repeat softly over the music while you drift off — even with the screen locked.'
          : 'Record an affirmation to loop it, or play the background sound on its own.'}
      </AppText>
      <AppText variant="label" tone="muted">
        Sleep timer
      </AppText>
      <View style={styles.chips}>
        <SegmentedControl
          options={[{ value: 'off', label: 'Off' }, ...SLEEP_TIMER_OPTIONS.map((m) => ({ value: String(m), label: `${m} min` }))]}
          value={minutes === null ? 'off' : String(minutes)}
          onChange={(v) => choose(v === 'off' ? null : (Number(v) as SleepTimerMinutes))}
        />
      </View>
      <Button
        title={recordingCount > 0 ? 'Play All on Loop' : 'Play Background Sound'}
        icon={<Repeat size={18} color="#FFFFFF" />}
        onPress={onPlayLoop}
      />
    </Wrap>
  );
}

const styles = StyleSheet.create({
  bare: { gap: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  desc: { marginTop: spacing.xs },
  chips: { marginTop: spacing.xs, marginBottom: spacing.md },
});
