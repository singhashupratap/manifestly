import { StyleSheet, View } from 'react-native';
import { Crown, MoreHorizontal, Pause, Play, Repeat } from 'lucide-react-native';
import { AppText, IconButton, PressableScale } from '@/components/ui';
import { radii, spacing } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';
import { formatDuration } from '@/lib/dates';
import type { VoiceRecording } from '@/types';
import { moodMeta } from '@/data/recordingMoods';

export interface RecordingRowProps {
  recording: VoiceRecording;
  active: boolean;
  playing: boolean;
  onTogglePlay: () => void;
  onMore: () => void;
  onRepeat: () => void;
  /** Shows a crown on the repeat button (free plan). */
  repeatLocked: boolean;
}

export const repeatLabel = (n: number | undefined) => (n === 0 ? '∞' : `${n ?? 1}×`);

export function RecordingRow({ recording, active, playing, onTogglePlay, onMore, onRepeat, repeatLocked }: RecordingRowProps) {
  const { colors } = useAppTheme();
  const mood = moodMeta(recording.mood);
  const date = new Date(recording.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return (
    <View style={[styles.row, { backgroundColor: active ? colors.primarySoft : colors.surface, borderColor: active ? colors.primary : colors.border }]}>
      <PressableScale
        onPress={onTogglePlay}
        pressedScale={0.9}
        accessibilityLabel={`${playing ? 'Pause' : 'Play'} ${recording.title}`}
        style={[styles.play, { backgroundColor: colors.primary }]}
      >
        {playing ? <Pause size={18} color="#FFFFFF" fill="#FFFFFF" /> : <Play size={18} color="#FFFFFF" fill="#FFFFFF" />}
      </PressableScale>
      <View style={styles.flex}>
        <AppText variant="bodyMedium" numberOfLines={1}>
          {recording.title}
        </AppText>
        <AppText variant="caption" tone="muted" numberOfLines={1}>
          {mood ? `${mood.emoji} ${mood.label} · ` : ''}
          {formatDuration(((recording.trimEndMs ?? recording.durationMs) - (recording.trimStartMs ?? 0)) / 1000)} · {date}
          {recording.script ? ` · “${recording.script}”` : ''}
        </AppText>
      </View>
      <PressableScale
        onPress={onRepeat}
        hapticStyle="selection"
        accessibilityRole="button"
        accessibilityLabel={`Repeat ${recording.title}: ${recording.repeat === 0 ? 'endless' : `${recording.repeat ?? 1} times`}. Change`}
        style={[styles.repeat, { borderColor: (recording.repeat ?? 1) !== 1 ? colors.primary : colors.border, backgroundColor: colors.surface }]}
      >
        <Repeat size={14} color={(recording.repeat ?? 1) !== 1 ? colors.primary : colors.textMuted} />
        <AppText variant="label" color={(recording.repeat ?? 1) !== 1 ? colors.primary : colors.textMuted}>
          {repeatLabel(recording.repeat)}
        </AppText>
        {repeatLocked ? <Crown size={11} color={colors.gold} /> : null}
      </PressableScale>
      <IconButton icon={<MoreHorizontal size={20} color={colors.textMuted} />} onPress={onMore} accessibilityLabel={`Options for ${recording.title}`} variant="plain" size={40} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.sm,
    paddingLeft: spacing.md,
    borderRadius: radii.xl,
    borderWidth: 1,
  },
  play: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: 2 },
  repeat: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 8, paddingVertical: 6, borderRadius: radii.pill, borderWidth: 1 },
});
