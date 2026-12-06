import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, StyleSheet, View, type LayoutChangeEvent, type ListViewToken } from 'react-native';
import { ChevronDown, ChevronUp, Heart, Palette, Share2 } from 'lucide-react-native';
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { ThemeBackground } from '@/components/backgrounds/ThemeBackground';
import { AppText, PressableScale } from '@/components/ui';
import { HIT_SLOP, radii, spacing, type AffirmationFont } from '@/constants/theme';
import type { FeedItem } from '@/features/affirmationFeed';
import { personalize } from '@/lib/text';
import type { Affirmation, BackgroundTheme } from '@/types';
import { AffirmationText } from './AffirmationText';

export interface AffirmationFeedProps {
  items: FeedItem[];
  theme: BackgroundTheme;
  font: AffirmationFont;
  firstName: string;
  favorites: string[];
  categoryLabel: string;
  emptyMessage?: string;
  onToggleFavorite: (a: Affirmation) => void;
  onShare: (a: Affirmation) => void;
  onOpenThemes: () => void;
  onOpenCategories: () => void;
  /** Fired when a page becomes the visible one (index 0 on first render). */
  onPageViewed: (index: number, a: Affirmation) => void;
}

/** Full-bleed affirmation card with vertical swipe paging (I Am-style). */
export function AffirmationFeed(props: AffirmationFeedProps) {
  const { items, theme, font, firstName, favorites, categoryLabel, emptyMessage } = props;
  const [height, setHeight] = useState(0);
  const [index, setIndex] = useState(0);
  const listRef = useRef<FlatList<FeedItem>>(null);
  const indexRef = useRef(0);
  const callbacks = useRef(props);
  callbacks.current = props;

  const onLayout = (e: LayoutChangeEvent) => {
    const h = Math.round(e.nativeEvent.layout.height);
    if (h !== height) setHeight(h);
  };

  // Reset to the top whenever the feed changes (new category, favourites).
  const firstKey = items[0]?.key;
  useEffect(() => {
    indexRef.current = 0;
    setIndex(0);
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
    if (items[0]) callbacks.current.onPageViewed(0, items[0].affirmation);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firstKey, items.length]);

  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: ListViewToken[] }) => {
    const first = viewableItems.find((v) => v.isViewable && v.index !== null);
    const item = first?.item as FeedItem | undefined;
    if (!first || first.index == null || !item || first.index === indexRef.current) return;
    indexRef.current = first.index;
    setIndex(first.index);
    callbacks.current.onPageViewed(first.index, item.affirmation);
  }).current;

  const current = items[index]?.affirmation;
  const isFavorite = current ? favorites.includes(current.id) : false;

  const renderItem = useCallback(
    ({ item }: { item: FeedItem }) => (
      <View style={[styles.page, { height }]}>
        <AffirmationText text={personalize(item.affirmation.text, firstName)} font={font} color={theme.textColor} />
      </View>
    ),
    [height, firstName, font, theme.textColor],
  );

  return (
    <View style={styles.card} onLayout={onLayout}>
      <ThemeBackground theme={theme} />

      {height > 0 && items.length > 0 ? (
        <FlatList
          ref={listRef}
          data={items}
          keyExtractor={(i) => i.key}
          renderItem={renderItem}
          pagingEnabled
          showsVerticalScrollIndicator={false}
          decelerationRate="fast"
          snapToInterval={height}
          getItemLayout={(_, i) => ({ length: height, offset: height * i, index: i })}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
          windowSize={3}
          initialNumToRender={2}
          maxToRenderPerBatch={3}
          accessibilityLabel="Affirmations. Swipe up for the next one."
        />
      ) : null}

      {items.length === 0 ? (
        <View style={[StyleSheet.absoluteFill, styles.empty]}>
          <AppText variant="body" color={theme.mutedTextColor} align="center">
            {emptyMessage ?? 'Nothing here yet.'}
          </AppText>
        </View>
      ) : null}

      {/* Top: category selector */}
      <View style={styles.top} pointerEvents="box-none">
        <PressableScale
          onPress={props.onOpenCategories}
          hapticStyle="selection"
          accessibilityLabel={`Category: ${categoryLabel}. Change category`}
          style={[styles.pill, { backgroundColor: theme.isLight ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.14)' }]}
        >
          <AppText variant="label" color={theme.textColor}>
            {categoryLabel}
          </AppText>
          <ChevronDown size={16} color={theme.textColor} />
        </PressableScale>
      </View>

      {/* Bottom: swipe hint + actions */}
      <View style={styles.bottom} pointerEvents="box-none">
        <View style={styles.hintSlot}>{index === 0 && items.length > 1 ? <SwipeHint color={theme.mutedTextColor} /> : null}</View>
        {current ? (
          <View style={styles.actions}>
            <RoundAction
              label="Change background"
              theme={theme}
              onPress={props.onOpenThemes}
              icon={<Palette size={22} color={theme.textColor} />}
            />
            <FavoriteButton theme={theme} active={isFavorite} onPress={() => props.onToggleFavorite(current)} />
            <RoundAction
              label="Share affirmation"
              theme={theme}
              onPress={() => props.onShare(current)}
              icon={<Share2 size={21} color={theme.textColor} />}
            />
          </View>
        ) : null}
      </View>
    </View>
  );
}

function RoundAction({
  icon,
  onPress,
  label,
  theme,
}: {
  icon: React.ReactNode;
  onPress: () => void;
  label: string;
  theme: BackgroundTheme;
}) {
  return (
    <PressableScale
      onPress={onPress}
      hitSlop={HIT_SLOP}
      pressedScale={0.88}
      accessibilityLabel={label}
      style={[styles.round, { backgroundColor: theme.isLight ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.14)' }]}
    >
      {icon}
    </PressableScale>
  );
}

function FavoriteButton({ active, onPress, theme }: { active: boolean; onPress: () => void; theme: BackgroundTheme }) {
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <PressableScale
      onPress={() => {
        scale.value = withSequence(withSpring(1.35, { damping: 6 }), withSpring(1));
        onPress();
      }}
      hapticStyle={active ? 'light' : 'success'}
      hitSlop={HIT_SLOP}
      pressedScale={0.88}
      accessibilityLabel={active ? 'Remove from favourites' : 'Add to favourites'}
      accessibilityState={{ selected: active }}
      style={[styles.round, styles.roundLarge, { backgroundColor: theme.isLight ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.18)' }]}
    >
      <Animated.View style={style}>
        <Heart size={26} color={active ? '#F2557A' : theme.textColor} fill={active ? '#F2557A' : 'transparent'} />
      </Animated.View>
    </PressableScale>
  );
}

function SwipeHint({ color }: { color: string }) {
  const reduceMotion = useReducedMotion();
  const y = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    y.value = withRepeat(withTiming(-6, { duration: 900, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, [reduceMotion, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return (
    <Animated.View entering={FadeIn.delay(1200)} style={[styles.hint, style]} pointerEvents="none">
      <ChevronUp size={18} color={color} />
      <AppText variant="caption" color={color}>
        Swipe up
      </AppText>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, borderRadius: radii.xxl, overflow: 'hidden' },
  page: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xxl, paddingBottom: spacing.xxxl },
  empty: { alignItems: 'center', justifyContent: 'center', padding: spacing.xxl },
  top: { position: 'absolute', top: spacing.lg, left: 0, right: 0, alignItems: 'center' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radii.pill,
  },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: spacing.lg, alignItems: 'center', gap: spacing.md },
  hintSlot: { height: 36, justifyContent: 'flex-end' },
  hint: { alignItems: 'center' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  round: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  roundLarge: { width: 58, height: 58, borderRadius: 29 },
});
