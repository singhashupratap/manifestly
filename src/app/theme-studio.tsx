import { useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Check, Crown, ImagePlus, Lock, Trash2, X } from 'lucide-react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AffirmationText } from '@/components/affirmation/AffirmationText';
import { ThemeBackground } from '@/components/backgrounds/ThemeBackground';
import { ThemeUnlockSheet } from '@/components/theme/ThemeUnlockSheet';
import { AppText, Button, IconButton, PressableScale, SegmentedControl } from '@/components/ui';
import { DEFAULT_THEME_ID, FREE_THEMES, THEME_PACKS, getTheme } from '@/constants/backgrounds';
import { radii, shadow, spacing, type AffirmationFont } from '@/constants/theme';
import { canUseTheme } from '@/features/gating';
import { useActiveTheme } from '@/hooks/useActiveTheme';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useEntitlement } from '@/hooks/useEntitlement';
import { openPaywall } from '@/hooks/useGate';
import { usePurchaseFlow } from '@/hooks/usePurchaseFlow';
import { createId } from '@/lib/id';
import { personalize } from '@/lib/text';
import { haptic } from '@/services/haptics';
import { deleteMedia, persistFile } from '@/services/mediaFiles';
import { PHOTO_THEME_PREFIX, isPhotoThemeId, usePhotoThemeStore, type PhotoDim } from '@/store/usePhotoThemeStore';
import { useSubscriptionStore } from '@/store/useSubscriptionStore';
import { useUserStore } from '@/store/useUserStore';
import type { BackgroundTheme } from '@/types';

const DIM_OPTIONS: { value: PhotoDim; label: string }[] = [
  { value: 'soft', label: 'Light' },
  { value: 'medium', label: 'Medium' },
  { value: 'strong', label: 'Dark' },
];

/** Screen 6 — Background & Theme Studio (free themes + premium store with live preview). */
export default function ThemeStudio() {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const active = useActiveTheme();
  const { tier, isPro, ownedPacks } = useEntitlement();
  const { trialAvailable, buyThemePack } = usePurchaseFlow();
  const packPrices = useSubscriptionStore((s) => s.catalog?.packPrices);
  const firstName = useUserStore((s) => s.profile.firstName);
  const font = useUserStore((s) => s.preferences.affirmationFont);
  const photos = usePhotoThemeStore((s) => s.photos);

  const [previewId, setPreviewId] = useState(active.id);
  const [previewFont, setPreviewFont] = useState<AffirmationFont>(font);
  const [unlockTarget, setUnlockTarget] = useState<BackgroundTheme | null>(null);
  const [buying, setBuying] = useState(false);
  const [importing, setImporting] = useState(false);

  const preview = getTheme(previewId);
  const unlocked = (t: BackgroundTheme) => canUseTheme(tier, t, ownedPacks).allowed;
  const previewUnlocked = unlocked(preview);
  const isApplied = previewId === active.id && previewFont === font;

  const sampleText = useMemo(() => personalize('I am a magnet for beautiful things, {name}.', firstName), [firstName]);

  const previewPhoto = isPhotoThemeId(previewId) ? photos.find((p) => p.id === previewId) : undefined;

  const addPhoto = async () => {
    if (!isPro) {
      openPaywall('photoTheme');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [9, 16], quality: 0.85 });
    if (result.canceled || !result.assets[0]) return;
    setImporting(true);
    try {
      const fileId = createId();
      const uri = await persistFile(result.assets[0].uri, 'themes', fileId, '.jpg');
      const id = `${PHOTO_THEME_PREFIX}${fileId}`;
      usePhotoThemeStore.getState().add({ id, uri, dim: 'medium', createdAt: new Date().toISOString() });
      setPreviewId(id);
      haptic.success();
    } catch {
      Alert.alert('Could not add photo', 'Please try another photo.');
    } finally {
      setImporting(false);
    }
  };

  const removePhoto = (id: string) => {
    Alert.alert('Remove this photo background?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          const removed = usePhotoThemeStore.getState().remove(id);
          deleteMedia(removed?.uri);
          if (useUserStore.getState().preferences.themeId === id) useUserStore.getState().setTheme(DEFAULT_THEME_ID);
          setPreviewId(active.id === id ? DEFAULT_THEME_ID : active.id);
        },
      },
    ]);
  };

  const apply = () => {
    if (!previewUnlocked && isPhotoThemeId(previewId)) {
      openPaywall('photoTheme');
      return;
    }
    if (!previewUnlocked) {
      setUnlockTarget(preview);
      return;
    }
    useUserStore.getState().setTheme(previewId);
    useUserStore.getState().setAffirmationFont(previewFont);
    haptic.success();
    router.back();
  };

  const buyPack = async () => {
    if (!unlockTarget?.packId) return;
    setBuying(true);
    try {
      const ok = await buyThemePack(unlockTarget.packId);
      if (ok) {
        // The store has updated synchronously; apply straight away.
        useUserStore.getState().setTheme(unlockTarget.id);
        useUserStore.getState().setAffirmationFont(previewFont);
        setUnlockTarget(null);
        router.back();
      }
    } finally {
      setBuying(false);
    }
  };

  const goPro = () => {
    setUnlockTarget(null);
    openPaywall('premiumTheme');
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.backgroundSolid }]}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.xs }]}>
        <AppText variant="title" style={styles.flex} accessibilityRole="header">
          Theme Studio
        </AppText>
        <IconButton icon={<X size={20} color={colors.text} />} onPress={() => router.back()} accessibilityLabel="Close" />
      </View>

      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: 140 + insets.bottom }]} showsVerticalScrollIndicator={false}>
        {/* Live preview */}
        <Animated.View key={`${previewId}-${previewPhoto?.dim ?? ''}`} entering={FadeIn.duration(300)} style={[styles.preview, shadow(3)]}>
          <ThemeBackground theme={preview} />
          <View style={styles.previewContent}>
            <AffirmationText text={sampleText} font={previewFont} color={preview.textColor} scale={0.9} />
          </View>
          {!previewUnlocked ? (
            <View style={[styles.previewBadge, { backgroundColor: 'rgba(0,0,0,0.35)' }]}>
              <Crown size={14} color="#F3DA97" />
              <AppText variant="caption" color="#FFFFFF">
                Preview
              </AppText>
            </View>
          ) : null}
        </Animated.View>

        {/* Font choice */}
        <View style={[styles.segment, { backgroundColor: colors.backgroundAlt }]} accessibilityRole="radiogroup">
          {(['serif', 'sans'] as const).map((f) => {
            const selected = previewFont === f;
            return (
              <PressableScale
                key={f}
                onPress={() => setPreviewFont(f)}
                hapticStyle="selection"
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={f === 'serif' ? 'Elegant serif font' : 'Modern sans font'}
                style={[styles.segmentItem, selected && { backgroundColor: colors.surface }, selected && shadow(1)]}
              >
                <AppText
                  variant="label"
                  style={{ fontFamily: f === 'serif' ? 'PlayfairDisplay_500Medium' : 'Inter_600SemiBold' }}
                  tone={selected ? 'default' : 'muted'}
                >
                  {f === 'serif' ? 'Aa Elegant' : 'Aa Modern'}
                </AppText>
              </PressableScale>
            );
          })}
        </View>

        <Section
          title="Your photos"
          subtitle="Affirm on a photo you love: family, your dream home, a favourite place."
          trailing={isPro ? 'Included in Pro' : 'Pro'}
          premium={!isPro}
        >
          <View style={styles.grid}>
            <PressableScale
              onPress={addPhoto}
              disabled={importing}
              accessibilityRole="button"
              accessibilityLabel={isPro ? 'Add a photo background' : 'Add your own photo background, Pro feature'}
              style={styles.tileWrap}
            >
              <View style={[styles.tileBorder, { borderColor: 'transparent' }]}>
                <View style={[styles.tile, styles.addTile, { borderColor: isPro ? colors.primary : colors.gold, backgroundColor: isPro ? colors.surface : colors.goldSoft }]}>
                  {isPro ? <ImagePlus size={24} color={colors.primary} /> : <Crown size={24} color={colors.gold} />}
                  <AppText variant="caption" align="center" color={isPro ? colors.primary : colors.gold} style={styles.tileName}>
                    {importing ? 'Adding…' : 'Add photo'}
                  </AppText>
                </View>
              </View>
            </PressableScale>
            {photos.map((p) => {
              const t = getTheme(p.id);
              return <ThemeTile key={p.id} theme={t} selected={p.id === previewId} applied={p.id === active.id} locked={!unlocked(t)} onPress={() => setPreviewId(p.id)} />;
            })}
          </View>
          {previewPhoto ? (
            <View style={styles.photoControls}>
              <AppText variant="label" tone="muted">
                Darken photo so words stay easy to read
              </AppText>
              <SegmentedControl
                options={DIM_OPTIONS}
                value={previewPhoto.dim}
                onChange={(dim) => usePhotoThemeStore.getState().setDim(previewPhoto.id, dim)}
              />
              <Button title="Remove this photo" variant="ghost" icon={<Trash2 size={18} color={colors.danger} />} onPress={() => removePhoto(previewPhoto.id)} />
            </View>
          ) : null}
        </Section>

        <Section title="Free themes">
          <View style={styles.grid}>
            {FREE_THEMES.map((t) => (
              <ThemeTile key={t.id} theme={t} selected={t.id === previewId} applied={t.id === active.id} locked={false} onPress={() => setPreviewId(t.id)} />
            ))}
          </View>
        </Section>

        {THEME_PACKS.map((pack) => {
          const owned = ownedPacks.includes(pack.id);
          const status = isPro ? 'Included in Pro' : owned ? 'Purchased' : packPrices?.[pack.id] ?? pack.fallbackPrice;
          return (
            <Section key={pack.id} title={pack.name} subtitle={pack.description} trailing={status} premium={!isPro && !owned}>
              <View style={styles.grid}>
                {pack.themeIds.map((id) => {
                  const t = getTheme(id);
                  return (
                    <ThemeTile
                      key={id}
                      theme={t}
                      selected={id === previewId}
                      applied={id === active.id}
                      locked={!unlocked(t)}
                      onPress={() => setPreviewId(id)}
                    />
                  );
                })}
              </View>
            </Section>
          );
        })}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.md), backgroundColor: colors.backgroundSolid, borderTopColor: colors.border }]}>
        <Button
          title={isApplied ? 'Applied' : previewUnlocked ? 'Apply Theme' : `Unlock ${preview.name}`}
          variant={previewUnlocked ? 'primary' : 'gold'}
          icon={previewUnlocked ? undefined : <Crown size={18} color="#2A1F08" />}
          onPress={apply}
          disabled={isApplied}
        />
      </View>

      <ThemeUnlockSheet
        theme={unlockTarget}
        packPrice={unlockTarget?.packId ? packPrices?.[unlockTarget.packId] ?? '$1.99' : ''}
        trialAvailable={trialAvailable}
        busy={buying}
        onClose={() => setUnlockTarget(null)}
        onGoPro={goPro}
        onBuyPack={buyPack}
      />
    </View>
  );
}

function Section({
  title,
  subtitle,
  trailing,
  premium = false,
  children,
}: {
  title: string;
  subtitle?: string;
  trailing?: string;
  premium?: boolean;
  children: React.ReactNode;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <View style={styles.flex}>
          <AppText variant="heading">{title}</AppText>
          {subtitle ? (
            <AppText variant="caption" tone="muted">
              {subtitle}
            </AppText>
          ) : null}
        </View>
        {trailing ? (
          <View style={[styles.tag, { backgroundColor: premium ? colors.goldSoft : colors.primarySoft }]}>
            <AppText variant="caption" color={premium ? colors.gold : colors.primary} style={styles.tagText}>
              {trailing}
            </AppText>
          </View>
        ) : null}
      </View>
      {children}
    </View>
  );
}

function ThemeTile({
  theme,
  selected,
  applied,
  locked,
  onPress,
}: {
  theme: BackgroundTheme;
  selected: boolean;
  applied: boolean;
  locked: boolean;
  onPress: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <PressableScale
      onPress={onPress}
      hapticStyle="selection"
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`${theme.name}${locked ? ', locked' : ''}${applied ? ', current theme' : ''}`}
      style={styles.tileWrap}
    >
      <View style={[styles.tileBorder, { borderColor: selected ? colors.primary : 'transparent' }]}>
        <View style={styles.tile}>
          <ThemeBackground theme={theme} animated={false} />
          <View style={styles.tileIcons}>
            {locked ? (
              <View style={styles.lock}>
                <Lock size={13} color="#FFFFFF" />
              </View>
            ) : applied ? (
              <View style={[styles.lock, { backgroundColor: colors.primary }]}>
                <Check size={13} color="#FFFFFF" strokeWidth={3} />
              </View>
            ) : null}
          </View>
          <AppText variant="caption" color={theme.textColor} style={styles.tileName} numberOfLines={1}>
            {theme.name}
          </AppText>
        </View>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.xl, paddingBottom: spacing.sm },
  scroll: { paddingHorizontal: spacing.xl, gap: spacing.xl },
  preview: { height: 260, borderRadius: radii.xxl, overflow: 'hidden' },
  previewContent: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  previewBadge: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  segment: { flexDirection: 'row', padding: 4, borderRadius: radii.pill },
  segmentItem: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: radii.pill },
  section: { gap: spacing.md },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  tag: { paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radii.pill },
  tagText: { fontFamily: 'Inter_600SemiBold' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tileWrap: { width: '31%' },
  tileBorder: { borderWidth: 2.5, borderRadius: radii.lg + 3, padding: 2 },
  tile: { aspectRatio: 0.72, borderRadius: radii.lg, overflow: 'hidden', justifyContent: 'space-between', padding: 8 },
  tileIcons: { alignItems: 'flex-end' },
  addTile: { alignItems: 'center', justifyContent: 'center', gap: spacing.xs, borderWidth: 1.5, borderStyle: 'dashed' },
  photoControls: { gap: spacing.sm },
  lock: { width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center' },
  tileName: { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.xl, paddingTop: spacing.md, borderTopWidth: StyleSheet.hairlineWidth },
});
