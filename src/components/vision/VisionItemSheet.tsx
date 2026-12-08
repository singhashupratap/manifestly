import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { Crown, Sparkles, Trash2 } from 'lucide-react-native';
import { AppText, BottomSheet, Button, Chip, PressableScale, SegmentedControl } from '@/components/ui';
import { fontFamilies, radii, spacing } from '@/constants/theme';
import { VISION_CATEGORIES, VISION_TEXT_IDEAS, VISION_TEXT_MAX } from '@/data/goals';
import { canUseVisionCategory, isProVisionCategory } from '@/features/gating';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useEntitlement } from '@/hooks/useEntitlement';
import { openPaywall } from '@/hooks/useGate';
import { haptic } from '@/services/haptics';
import { mediaUri } from '@/services/mediaFiles';
import type { VisionCategory, VisionItem, VisionTextStyle } from '@/types';
import { DEFAULT_VISION_TEXT_STYLE, VISION_COLORS, VISION_FONTS, VISION_POSITIONS, VisionText } from './VisionText';

export type VisionItemPatch = {
  caption: string;
  category: VisionCategory;
  textStyle: VisionTextStyle;
};

/** Write your own words on a vision photo (with a live preview), pick its style and category, or remove it. */
export function VisionItemSheet({
  item,
  progressLabel,
  hasNext = false,
  onClose,
  onSave,
  onDelete,
}: {
  item: VisionItem | null;
  /** e.g. "Photo 1 of 3" while writing on several new photos in a row. */
  progressLabel?: string;
  /** Another new photo follows this one. */
  hasNext?: boolean;
  onClose: () => void;
  onSave: (patch: VisionItemPatch) => void;
  onDelete: () => void;
}) {
  const { colors } = useAppTheme();
  const { width, height } = useWindowDimensions();
  const [caption, setCaption] = useState('');
  const [category, setCategory] = useState<VisionCategory>('career');
  const [textStyle, setTextStyle] = useState<VisionTextStyle>(DEFAULT_VISION_TEXT_STYLE);
  const { tier } = useEntitlement();
  const [lockedTapped, setLockedTapped] = useState(false);

  useEffect(() => {
    if (item) {
      setCaption(item.caption);
      setCategory(item.category);
      setTextStyle(item.textStyle ?? DEFAULT_VISION_TEXT_STYLE);
      setLockedTapped(false);
    }
  }, [item]);

  const patchStyle = (p: Partial<VisionTextStyle>) => setTextStyle((s) => ({ ...s, ...p }));
  const ideas = VISION_TEXT_IDEAS[category];
  const ratio = item && item.width && item.height ? Math.max(0.55, item.height / item.width) : 0.7;

  return (
    <BottomSheet visible={item !== null} onClose={onClose} title="Write on your vision" subtitle={progressLabel}>
      {item ? (
        <>
          {/* Stays in view while typing and styling. */}
          <View
            style={[
              styles.preview,
              {
                height: Math.round(Math.min((width - spacing.xl * 2) * ratio, height * 0.26)),
                backgroundColor: colors.backgroundAlt,
              },
            ]}
          >
            <Image source={{ uri: mediaUri(item.uri) }} style={StyleSheet.absoluteFill} contentFit="cover" />
            <VisionText text={caption || 'Your words appear here'} style={textStyle} size={22} numberOfLines={4} padding={spacing.md} />
          </View>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <View style={styles.section}>
              <View style={styles.labelRow}>
                <AppText variant="label" tone="muted">
                  Your words
                </AppText>
                <AppText variant="caption" tone="subtle">
                  {caption.length}/{VISION_TEXT_MAX}
                </AppText>
              </View>
              <TextInput
                value={caption}
                onChangeText={setCaption}
                placeholder="Write it as if it's already true…"
                placeholderTextColor={colors.textSubtle}
                selectionColor={colors.primary}
                maxLength={VISION_TEXT_MAX}
                multiline
                accessibilityLabel="Your words on this photo"
                style={[
                  styles.input,
                  {
                    color: colors.text,
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.ideaScroll} contentContainerStyle={styles.ideas} keyboardShouldPersistTaps="handled">
                <View style={styles.ideaIcon}>
                  <Sparkles size={16} color={colors.primary} />
                </View>
                {ideas.map((idea) => (
                  <Chip key={idea} label={idea} selected={caption === idea} onPress={() => setCaption(idea)} />
                ))}
              </ScrollView>
            </View>

            <View style={styles.section}>
              <AppText variant="label" tone="muted">
                Style
              </AppText>
              <View style={styles.fontRow}>
                {VISION_FONTS.map((f) => {
                  const selected = textStyle.font === f.id;
                  return (
                    <PressableScale
                      key={f.id}
                      onPress={() => patchStyle({ font: f.id })}
                      hapticStyle="selection"
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      accessibilityLabel={`${f.label} font`}
                      style={[
                        styles.fontOption,
                        {
                          borderColor: selected ? colors.primary : colors.border,
                          backgroundColor: selected ? colors.primarySoft : colors.surface,
                        },
                      ]}
                    >
                      <AppText
                        style={{
                          fontFamily: f.family,
                          fontSize: 20,
                          lineHeight: 26,
                        }}
                        color={selected ? colors.primary : colors.text}
                      >
                        Aa
                      </AppText>
                      <AppText variant="caption" tone="muted">
                        {f.label}
                      </AppText>
                    </PressableScale>
                  );
                })}
              </View>
              <View style={styles.colorRow}>
                {VISION_COLORS.map((c) => {
                  const selected = textStyle.color === c.id;
                  return (
                    <PressableScale
                      key={c.id}
                      onPress={() => patchStyle({ color: c.id })}
                      hapticStyle="selection"
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      accessibilityLabel={`${c.label} text`}
                      style={styles.colorOption}
                    >
                      <View
                        style={[
                          styles.swatchRing,
                          {
                            borderColor: selected ? colors.primary : 'transparent',
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.swatch,
                            {
                              backgroundColor: c.id === 'label' ? '#FFFFFF' : c.swatch,
                              borderColor: colors.border,
                            },
                          ]}
                        >
                          {c.id === 'label' ? (
                            <AppText style={styles.labelSwatchText} color={c.text}>
                              Aa
                            </AppText>
                          ) : null}
                        </View>
                      </View>
                      <AppText variant="caption" tone={selected ? 'primary' : 'muted'}>
                        {c.label}
                      </AppText>
                    </PressableScale>
                  );
                })}
              </View>
              <SegmentedControl options={VISION_POSITIONS} value={textStyle.position} onChange={(position) => patchStyle({ position })} />
            </View>

            <View style={styles.section}>
              <AppText variant="label" tone="muted">
                Category
              </AppText>
              <View style={styles.chips}>
                {VISION_CATEGORIES.map((c) => (
                  <Chip
                    key={c.id}
                    label={c.title}
                    emoji={c.emoji}
                    selected={category === c.id}
                    trailing={isProVisionCategory(c.id) ? <Crown size={14} color={colors.gold} /> : undefined}
                    onPress={() => {
                      // A photo already filed under a Pro category keeps it; free users just can't pick it.
                      if (category !== c.id && !canUseVisionCategory(tier, c.id).allowed) {
                        haptic.warning();
                        setLockedTapped(true);
                        return;
                      }
                      setCategory(c.id);
                    }}
                  />
                ))}
              </View>
              {lockedTapped ? (
                <PressableScale
                  onPress={() => {
                    onClose();
                    // Let the sheet close first, so the paywall is not hidden behind it.
                    setTimeout(() => openPaywall('wishes'), 250);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Wishes is for Pro members. Go Pro"
                  style={[styles.proNote, { backgroundColor: colors.goldSoft, borderColor: colors.gold }]}
                >
                  <Crown size={16} color={colors.gold} />
                  <AppText variant="caption" style={styles.proNoteText}>
                    🌠 Wishes is for Pro members. Tap to go Pro.
                  </AppText>
                </PressableScale>
              ) : null}
            </View>

            <Button title={hasNext ? 'Save & next' : 'Save'} onPress={() => onSave({ caption: caption.trim(), category, textStyle })} />
            <Button title="Remove photo" variant="ghost" icon={<Trash2 size={18} color={colors.danger} />} onPress={onDelete} />
          </ScrollView>
        </>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  proNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    padding: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1,
  },
  proNoteText: { flex: 1, fontFamily: fontFamilies.sansSemiBold },
  scroll: { flexGrow: 0, marginHorizontal: -spacing.xl },
  body: {
    gap: spacing.lg,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xs,
  },
  preview: { width: '100%', borderRadius: radii.xl, overflow: 'hidden' },
  section: { gap: spacing.sm },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  input: {
    minHeight: 72,
    borderWidth: 1,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    fontFamily: fontFamilies.sans,
    fontSize: 16,
    lineHeight: 22,
    textAlignVertical: 'top',
  },
  ideaScroll: { marginHorizontal: -spacing.xl, flexGrow: 0 },
  ideas: {
    gap: spacing.xs,
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
  },
  ideaIcon: { width: 24, alignItems: 'center' },
  fontRow: { flexDirection: 'row', gap: spacing.xs },
  fontOption: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radii.lg,
    borderWidth: 1,
  },
  colorRow: { flexDirection: 'row', justifyContent: 'space-between' },
  colorOption: { alignItems: 'center', gap: 4, flex: 1 },
  swatchRing: { padding: 3, borderRadius: 24, borderWidth: 2 },
  swatch: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelSwatchText: {
    fontFamily: fontFamilies.sansBold,
    fontSize: 12,
    lineHeight: 16,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
});
