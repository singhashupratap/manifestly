import { StyleSheet, View } from 'react-native';
import { MoreHorizontal, Pause, Play } from 'lucide-react-native';
import { AppText, IconButton, PressableScale } from '@/components/ui';
import { radii, spacing } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';
import { formatDuration } from '@/lib/dates';
import type { VoiceRecording } from '@/types';

export interface RecordingRowProps {
  recording: VoiceRecording;
  active: boolean;
  playing: boolean;
  onTogglePlay: () => void;
  onMore: () => void;
}

export function RecordingRow({ recording, active, playing, onTogglePlay, onMore }: RecordingRowProps) {
  const { colors } = useAppTheme();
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
          {formatDuration(recording.durationMs / 1000)} · {date}
          {recording.script ? ` · “${recording.script}”` : ''}
        </AppText>
      </View>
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
});
