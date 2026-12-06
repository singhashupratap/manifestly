import { ScrollView, StyleSheet, View } from 'react-native';
import Slider from '@react-native-community/slider';
import { Crown, Mic, Music2 } from 'lucide-react-native';
import { AppText, Chip, GlassCard } from '@/components/ui';
import { spacing } from '@/constants/theme';
import { SOUNDSCAPES } from '@/data/soundscapes';
import { canUseSoundscape } from '@/features/gating';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useEntitlement } from '@/hooks/useEntitlement';
import { useGate } from '@/hooks/useGate';
import { refreshSoundscape, refreshVolumes } from '@/services/audioEngine';
import { useAudioLibraryStore } from '@/store/useAudioLibraryStore';

/** Background sound mixer: soundscape picker + independent Voice / Music volume. */
export function MixerCard() {
  const { colors } = useAppTheme();
  const { tier } = useEntitlement();
  const guard = useGate();
  const mixer = useAudioLibraryStore((s) => s.mixer);

  const choose = (id: string) => {
    const gate = useAudioLibraryStore.getState().setSoundscape(id);
    if (!guard(gate)) return;
    refreshSoundscape();
  };

  const setVolume = (key: 'voiceVolume' | 'musicVolume', value: number) => {
    useAudioLibraryStore.getState().setVolumes({ [key]: value });
    refreshVolumes();
  };

  return (
    <GlassCard>
      <AppText variant="heading">Background sound</AppText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipScroll}>
        {SOUNDSCAPES.map((s) => {
          const locked = !canUseSoundscape(tier, s).allowed;
          return (
            <Chip
              key={s.id}
              label={s.title}
              selected={mixer.soundscapeId === s.id}
              onPress={() => choose(s.id)}
              trailing={locked ? <Crown size={14} color={colors.gold} /> : undefined}
            />
          );
        })}
      </ScrollView>

      <VolumeRow icon={<Mic size={18} color={colors.textMuted} />} label="Voice" value={mixer.voiceVolume} onChange={(v) => setVolume('voiceVolume', v)} />
      <VolumeRow icon={<Music2 size={18} color={colors.textMuted} />} label="Music" value={mixer.musicVolume} onChange={(v) => setVolume('musicVolume', v)} />
    </GlassCard>
  );
}

function VolumeRow({ icon, label, value, onChange }: { icon: React.ReactNode; label: string; value: number; onChange: (v: number) => void }) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.volume}>
      {icon}
      <AppText variant="label" style={styles.volumeLabel}>
        {label}
      </AppText>
      <Slider
        style={styles.slider}
        minimumValue={0}
        maximumValue={1}
        step={0.01}
        value={value}
        onValueChange={onChange}
        minimumTrackTintColor={colors.primary}
        maximumTrackTintColor={colors.border}
        thumbTintColor={colors.primary}
        accessibilityLabel={`${label} volume`}
      />
      <AppText variant="caption" tone="muted" style={styles.percent} align="right">
        {Math.round(value * 100)}%
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  chipScroll: { marginHorizontal: -spacing.lg, marginTop: spacing.sm, marginBottom: spacing.md },
  chips: { gap: spacing.xs, paddingHorizontal: spacing.lg },
  volume: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, height: 44 },
  volumeLabel: { width: 48 },
  slider: { flex: 1, height: 40 },
  percent: { width: 40, fontVariant: ['tabular-nums'] },
});
