import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';
import type { Voice } from 'expo-speech';
import { Crown, Languages, Square, Volume2 } from 'lucide-react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { LanguageSheet } from '@/components/home/LanguageSheet';
import { AppText, Button, Chip, GlassCard, PressableScale, SegmentedControl } from '@/components/ui';
import { radii, spacing } from '@/constants/theme';
import { getSoundscape } from '@/data/soundscapes';
import { languageMeta, localizedText } from '@/data/i18n';
import { buildFeed } from '@/features/affirmationFeed';
import { canUseTextToSpeech, hasPro, visibleCustomAffirmations } from '@/features/gating';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useEntitlement } from '@/hooks/useEntitlement';
import { openPaywall, useGate } from '@/hooks/useGate';
import { deviceLocale } from '@/lib/region';
import { personalize } from '@/lib/text';
import { readAloud, stopReadAloud, useReadAloudStore, voicesFor } from '@/services/speech';
import { useAudioLibraryStore } from '@/store/useAudioLibraryStore';
import { toAffirmation, useAffirmationStore } from '@/store/useAffirmationStore';
import { useProgressStore } from '@/store/useProgressStore';
import { useUserStore } from '@/store/useUserStore';
import { getAffirmation } from '@/data/affirmations';

type Source = 'mix' | 'mine' | 'favorites';
const SOURCES: { value: Source; label: string }[] = [
  { value: 'mix', label: "Today's mix" },
  { value: 'mine', label: 'Mine' },
  { value: 'favorites', label: 'Favourites' },
];
const SPEEDS = [
  { value: '0.75', label: 'Slow' },
  { value: '0.9', label: 'Calm' },
  { value: '1', label: 'Normal' },
];
const REPEATS = [
  { value: '1', label: '1×' },
  { value: '3', label: '3×' },
  { value: '5', label: '5×' },
];
const MIX_LINES = 10;
const MAX_VOICES = 8;

/** "Read Aloud": the phone reads your affirmations in your language, over background music. Pro. */
export function ReadAloudCard() {
  const { colors } = useAppTheme();
  const { tier } = useEntitlement();
  const guard = useGate();
  const pro = hasPro(tier);

  const firstName = useUserStore((s) => s.profile.firstName);
  const categories = useUserStore((s) => s.preferences.feedCategories);
  const language = useUserStore((s) => s.preferences.affirmationLanguage);
  const form = useUserStore((s) => s.preferences.grammarForm);
  const custom = useAffirmationStore((s) => s.custom);
  const favorites = useProgressStore((s) => s.favorites);
  const soundscapeId = useAudioLibraryStore((s) => s.mixer.soundscapeId);
  const speaking = useReadAloudStore();

  const [source, setSource] = useState<Source>('mix');
  const [speed, setSpeed] = useState('0.9');
  const [repeat, setRepeat] = useState('1');
  const [music, setMusic] = useState(true);
  const [voices, setVoices] = useState<Voice[]>([]);
  const [voiceId, setVoiceId] = useState<string | null>(null);
  const [languageOpen, setLanguageOpen] = useState(false);
  const [sampleDone, setSampleDone] = useState(false);
  const wasSample = useRef(false);

  const meta = languageMeta(language);
  const speechTag = language === 'en' && deviceLocale().startsWith('en') ? deviceLocale() : meta.speech;

  useEffect(() => {
    let alive = true;
    setVoiceId(null);
    void voicesFor(speechTag).then((v) => {
      if (alive) setVoices(v.slice(0, MAX_VOICES));
    });
    return () => {
      alive = false;
    };
  }, [speechTag]);

  // A free sample stops when leaving the screen; full sessions keep going (like music).
  useEffect(() => () => {
    if (useReadAloudStore.getState().sample) stopReadAloud();
  }, []);

  // When a free sample ends, show the upgrade prompt.
  useEffect(() => {
    if (speaking.status !== 'idle') wasSample.current = speaking.sample;
    else if (wasSample.current) {
      wasSample.current = false;
      setSampleDone(true);
    }
  }, [speaking.status, speaking.sample]);

  const lines = useMemo(() => {
    const own = custom.slice(0, visibleCustomAffirmations(tier)).map(toAffirmation);
    let list;
    if (source === 'mine') list = own;
    else if (source === 'favorites')
      list = favorites.map((id) => own.find((a) => a.id === id) ?? getAffirmation(id)).filter((a) => a !== undefined);
    else list = buildFeed({ kind: 'mix', categories }, tier, undefined, own).slice(0, MIX_LINES + own.length).map((f) => f.affirmation);
    return list.map((a) => personalize(localizedText(a, language, form), firstName));
  }, [source, custom, favorites, categories, tier, language, form, firstName]);

  const start = (sample: boolean) => {
    if (!sample && !guard(canUseTextToSpeech(tier))) return;
    setSampleDone(false);
    void readAloud({
      lines,
      language: speechTag,
      voice: voiceId,
      rate: Number(speed),
      repeat: Number(repeat),
      withMusic: music && !sample,
      title: 'Read aloud',
      sample,
    });
  };

  const active = speaking.status !== 'idle';
  const emptyMessage =
    source === 'mine' ? 'Write your own affirmation on the Home card (✏️ Write) to hear it here.' : source === 'favorites' ? 'Tap ♥ Save on any affirmation to hear it here.' : null;

  return (
    <GlassCard>
      <View style={styles.body}>
        <View style={styles.header}>
          <View style={[styles.iconWrap, { backgroundColor: colors.primarySoft }]}>
            <Volume2 size={20} color={colors.primary} />
          </View>
          <View style={styles.flex}>
            <AppText variant="heading">Read Aloud</AppText>
            <AppText variant="caption" tone="muted">
              A calm voice reads your affirmations to you.
            </AppText>
          </View>
          {!pro ? <Crown size={18} color={colors.gold} /> : null}
        </View>

        <SegmentedControl options={SOURCES} value={source} onChange={setSource} />

        <View style={styles.row}>
          <AppText variant="label" tone="muted" style={styles.rowLabel}>
            Language
          </AppText>
          <PressableScale
            onPress={() => setLanguageOpen(true)}
            hapticStyle="selection"
            accessibilityLabel={`Language: ${meta.label}. Change`}
            style={[styles.langPill, { borderColor: colors.border, backgroundColor: colors.surface }]}
          >
            <Languages size={16} color={colors.primary} />
            <AppText variant="label">{meta.native}</AppText>
          </PressableScale>
        </View>

        {voices.length > 0 ? (
          <View style={styles.section}>
            <AppText variant="label" tone="muted">
              Voice
            </AppText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll} contentContainerStyle={styles.chips}>
              <Chip label="Default" selected={voiceId === null} onPress={() => setVoiceId(null)} />
              {voices.map((v) => (
                <Chip key={v.identifier} label={v.name.replace(/\s*\(.*\)$/, '')} selected={voiceId === v.identifier} onPress={() => setVoiceId(v.identifier)} />
              ))}
            </ScrollView>
          </View>
        ) : (
          <AppText variant="caption" tone="muted">
            No {meta.label} voice found on this phone yet. It will use the closest one. To add one: iPhone → Settings → Accessibility → Spoken Content → Voices; Android →
            Settings → Text-to-speech.
          </AppText>
        )}

        <View style={styles.section}>
          <AppText variant="label" tone="muted">
            Speed
          </AppText>
          <SegmentedControl options={SPEEDS} value={speed} onChange={setSpeed} />
        </View>
        <View style={styles.section}>
          <AppText variant="label" tone="muted">
            Repeat each affirmation
          </AppText>
          <SegmentedControl options={REPEATS} value={repeat} onChange={setRepeat} />
        </View>

        <View style={styles.row}>
          <View style={styles.flex}>
            <AppText variant="label">Background music</AppText>
            <AppText variant="caption" tone="muted">
              {getSoundscape(soundscapeId).title} · change it in Background sound below
            </AppText>
          </View>
          <Switch value={music} onValueChange={setMusic} trackColor={{ true: colors.primary, false: colors.border }} accessibilityLabel="Background music" />
        </View>

        {active ? (
          <Animated.View entering={FadeIn} style={[styles.now, { backgroundColor: colors.primarySoft }]} accessibilityLiveRegion="polite">
            <AppText variant="overline" tone="primary">
              {speaking.status === 'paused' ? 'Paused' : 'Reading'} · {speaking.index + 1} of {speaking.total}
            </AppText>
            <AppText variant="bodyMedium" numberOfLines={3}>
              {speaking.current}
            </AppText>
          </Animated.View>
        ) : null}

        {sampleDone && !pro ? (
          <Animated.View entering={FadeIn} style={[styles.now, { backgroundColor: colors.goldSoft }]}>
            <AppText variant="bodyMedium">Liked it? Go Pro to have all your affirmations read to you — with music, on repeat, in 9 languages.</AppText>
          </Animated.View>
        ) : null}

        {emptyMessage && lines.length === 0 ? (
          <AppText variant="caption" tone="muted" align="center">
            {emptyMessage}
          </AppText>
        ) : null}

        {active ? (
          <Button title="Stop" variant="secondary" icon={<Square size={16} color={colors.text} fill={colors.text} />} onPress={stopReadAloud} />
        ) : pro ? (
          <Button title={`Read ${lines.length} affirmation${lines.length === 1 ? '' : 's'}`} icon={<Volume2 size={18} color="#FFFFFF" />} onPress={() => start(false)} disabled={lines.length === 0} />
        ) : (
          <View style={styles.freeActions}>
            <Button title="Hear a sample" variant="secondary" icon={<Volume2 size={18} color={colors.text} />} onPress={() => start(true)} disabled={lines.length === 0} />
            <Button title="Unlock Read Aloud" variant="gold" icon={<Crown size={18} color="#3A2A05" />} onPress={() => openPaywall('textToSpeech')} />
          </View>
        )}
      </View>
      <LanguageSheet visible={languageOpen} onClose={() => setLanguageOpen(false)} />
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  iconWrap: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rowLabel: { flex: 1 },
  langPill: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radii.pill, borderWidth: 1 },
  section: { gap: spacing.xs },
  chipScroll: { marginHorizontal: -spacing.lg, flexGrow: 0 },
  chips: { gap: spacing.xs, paddingHorizontal: spacing.lg },
  now: { padding: spacing.md, borderRadius: radii.lg, gap: 4 },
  freeActions: { gap: spacing.sm },
});
