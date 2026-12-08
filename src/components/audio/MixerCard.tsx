import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Slider from '@react-native-community/slider';
import { Crown, Headphones, Mic, Music2, X } from 'lucide-react-native';
import { AppText, Button, Chip, GlassCard, IconButton } from '@/components/ui';
import { spacing } from '@/constants/theme';
import { SOUNDSCAPES, getSoundscape } from '@/data/soundscapes';
import { canUseSoundscape } from '@/features/gating';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useEntitlement } from '@/hooks/useEntitlement';
import { openPaywall, useGate } from '@/hooks/useGate';
import { playVoiceSession, previewSoundscape, refreshSoundscape, refreshVolumes, stopSoundPreview, togglePlayPause } from '@/services/audioEngine';
import { useAudioLibraryStore } from '@/store/useAudioLibraryStore';
import { usePlaybackStore } from '@/store/usePlaybackStore';

/** Background sound mixer: soundscape picker + independent Voice / Music volume. */
export function MixerCard({ bare = false }: { bare?: boolean } = {}) {
  const { colors } = useAppTheme();
  const { tier } = useEntitlement();
  const guard = useGate();
  const mixer = useAudioLibraryStore((s) => s.mixer);
  const preview = usePlaybackStore((s) => s.soundPreview);

  // Stop an audition when leaving the screen.
  useEffect(() => () => stopSoundPreview(), []);

  const choose = (id: string) => {
    const soundscape = getSoundscape(id);
    if (!canUseSoundscape(tier, soundscape).allowed) {
      // Free users audition locked sounds for 20s instead of hitting a wall.
      if (preview?.id === id) stopSoundPreview();
      else void previewSoundscape(id);
      return;
    }
    stopSoundPreview();
    const gate = useAudioLibraryStore.getState().setSoundscape(id);
    if (!guard(gate)) return;
    const playback = usePlaybackStore.getState();
    if (playback.status !== 'idle' && playback.kind === 'voice') {
      // Tapping the sound that is already on pauses / resumes it; another sound swaps the bed.
      if (playback.bedId === id) togglePlayPause();
      else refreshSoundscape();
      return;
    }
    if (playback.status === 'playing') return; // a meditation keeps its own music
    // Nothing playing: let people hear the sound they picked (it loops until they stop it).
    void playVoiceSession([], { loop: false, title: soundscape.title });
  };

  const setVolume = (key: 'voiceVolume' | 'musicVolume', value: number) => {
    useAudioLibraryStore.getState().setVolumes({ [key]: value });
    refreshVolumes();
  };

  const Wrap = bare ? View : GlassCard;
  return (
    <Wrap>
      <AppText variant={bare ? 'label' : 'heading'} tone={bare ? 'muted' : undefined}>
        Background sound
      </AppText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipScroll}>
        {SOUNDSCAPES.map((s) => {
          const locked = !canUseSoundscape(tier, s).allowed;
          return (
            <Chip
              key={s.id}
              label={s.title}
              selected={preview ? preview.id === s.id : mixer.soundscapeId === s.id}
              onPress={() => choose(s.id)}
              trailing={locked ? <Crown size={14} color={colors.gold} /> : undefined}
            />
          );
        })}
      </ScrollView>

      {preview ? <PreviewRow id={preview.id} endsAt={preview.endsAt} /> : null}

      <VolumeRow icon={<Mic size={18} color={colors.textMuted} />} label="Voice" value={mixer.voiceVolume} onChange={(v) => setVolume('voiceVolume', v)} />
      <VolumeRow icon={<Music2 size={18} color={colors.textMuted} />} label="Music" value={mixer.musicVolume} onChange={(v) => setVolume('musicVolume', v)} />
    </Wrap>
  );
}

function PreviewRow({ id, endsAt }: { id: string; endsAt: number }) {
  const { colors } = useAppTheme();
  const [left, setLeft] = useState(() => Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)));
  useEffect(() => {
    const t = setInterval(() => setLeft(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000))), 500);
    return () => clearInterval(t);
  }, [endsAt]);
  return (
    <View style={[styles.preview, { backgroundColor: colors.primarySoft, borderColor: colors.primary }]} accessibilityLiveRegion="polite">
      <Headphones size={18} color={colors.primary} />
      <View style={styles.flex}>
        <AppText variant="label" color={colors.primary} numberOfLines={1}>
          {getSoundscape(id).title}
        </AppText>
        <AppText variant="caption" tone="muted" numberOfLines={1}>
          Free preview · {left}s left
        </AppText>
      </View>
      <Button
        title="Unlock"
        size="md"
        onPress={() => {
          stopSoundPreview();
          openPaywall('frequencyLibrary');
        }}
      />
      <IconButton icon={<X size={18} color={colors.textMuted} />} variant="plain" size={32} onPress={stopSoundPreview} accessibilityLabel="Stop preview" />
    </View>
  );
}

export function VolumeRow({ icon, label, value, onChange }: { icon: React.ReactNode; label: string; value: number; onChange: (v: number) => void }) {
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
  preview: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, borderRadius: 16, borderWidth: 1, marginBottom: spacing.md },
  flex: { flex: 1 },
  volume: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, height: 44 },
  volumeLabel: { width: 48 },
  slider: { flex: 1, height: 40 },
  percent: { width: 40, fontVariant: ['tabular-nums'] },
});
