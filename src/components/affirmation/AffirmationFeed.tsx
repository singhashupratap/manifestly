import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, View, type LayoutChangeEvent, type ListViewToken } from 'react-native';
import { ChevronDown, ChevronUp, Crown, Heart, Languages, Palette, PenLine, Share2, Target } from 'lucide-react-native';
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
  type SharedValue,
} from 'react-native-reanimated';
import { ThemeBackground } from '@/components/backgrounds/ThemeBackground';
import { AppText, Button, PressableScale } from '@/components/ui';
import { HIT_SLOP, radii, spacing, type AffirmationFont } from '@/constants/theme';
import type { FeedItem } from '@/features/affirmationFeed';
import { personalize } from '@/lib/text';
import type { Affirmation, BackgroundTheme } from '@/types';
import { coachRef } from '@/components/tour/CoachTour';
import { AffirmationText } from './AffirmationText';
import { HeartBurst, HoldToAffirm, RevealOnFocus } from './AffirmInteractions';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';

export interface AffirmationFeedProps {
  items: FeedItem[];
  theme: BackgroundTheme;
  font: AffirmationFont;
  firstName: string;
  favorites: string[];
  categoryLabel: string;
  emptyMessage?: string;
  emptyAction?: { label: string; onPress: () => void };
  onToggleFavorite: (a: Affirmation) => void;
  onShare: (a: Affirmation) => void;
  onOpenThemes: () => void;
  onOpenCategories: () => void;
  /** Text to show for an affirmation (language + grammar already applied, before {name}). */
  textFor: (a: Affirmation) => string;
  languageLabel: string;
  onOpenLanguage: () => void;
  onAddCustom: () => void;
  onChant: (a: Affirmation) => void;
  /** Fired when a page becomes the visible one (index 0 on first render). */
  onPageViewed: (index: number, a: Affirmation) => void;
  /** Adds a final "unlock more" page after the last affirmation (free daily limit). */
  upsell?: { title: string; body: string; cta: string; onPress: () => void } | null;
  /** No card of its own: the screen already shows the theme, so it stays clear behind the text. */
  transparent?: boolean;
  /** Background motion runs only while true (pass the screen's focus). Default true. */
  active?: boolean;
}

const UPSELL_KEY = '__upsell__';

/** Full-bleed affirmation card with vertical swipe paging (I Am-style). */
export function AffirmationFeed(props: AffirmationFeedProps) {
  const { items: affirmations, theme, font, firstName, favorites, categoryLabel, emptyMessage, upsell } = props;
  const items = useMemo(
    () => (upsell && affirmations.length > 0 ? [...affirmations, { key: UPSELL_KEY, affirmation: affirmations[0].affirmation }] : affirmations),
    [affirmations, upsell],
  );
  const [height, setHeight] = useState(0);
  const [index, setIndex] = useState(0);
  const listRef = useRef<FlatList<FeedItem>>(null);
  const indexRef = useRef(0);
  const callbacks = useRef(props);
  callbacks.current = props;
  const [burst, setBurst] = useState(0);
  /** 0–1 while the user holds "Hold to feel it"; gently enlarges the text. */
  const holding = useSharedValue(0);

  // Double tap = save (never un-saves, like a "like"), with a heart pop.
  const onDoubleTap = useCallback((key: string) => {
    const item = callbacks.current.items.find((i) => i.key === key);
    if (!item) return;
    setBurst((n) => n + 1);
    if (!callbacks.current.favorites.includes(item.affirmation.id)) callbacks.current.onToggleFavorite(item.affirmation);
  }, []);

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
    if (item.key !== UPSELL_KEY) callbacks.current.onPageViewed(first.index, item.affirmation);
  }).current;

  const onUpsellPage = items[index]?.key === UPSELL_KEY;
  const current = onUpsellPage ? undefined : items[index]?.affirmation;
  const isFavorite = current ? favorites.includes(current.id) : false;

  const renderItem = useCallback(
    ({ item, index: itemIndex }: { item: FeedItem; index: number }) => {
      const upsellPage = item.key === UPSELL_KEY ? callbacks.current.upsell : null;
      return (
        <FeedPage
          item={item}
          upsell={upsellPage ?? null}
          text={upsellPage ? '' : personalize(callbacks.current.textFor(item.affirmation), firstName)}
          focused={itemIndex === index}
          height={height}
          font={font}
          theme={theme}
          transparent={!!props.transparent}
          holding={holding}
          onDoubleTap={onDoubleTap}
        />
      );
    },
    // `index` is a dependency, but every page is memoized: only the two pages whose
    // focus changed re-render on a swipe, not the whole window.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [height, firstName, font, theme, props.languageLabel, props.transparent, index, onDoubleTap, holding],
  );

  return (
    <View style={[styles.card, props.transparent && styles.cardClear]} onLayout={onLayout}>
      {props.transparent ? null : <ThemeBackground theme={theme} animated={props.active !== false} />}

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
          extraData={index}
          accessibilityLabel="Affirmations. Swipe up for the next one."
        />
      ) : null}

      <HeartBurst trigger={burst} />

      {items.length === 0 ? (
        <View style={[StyleSheet.absoluteFill, styles.empty]}>
          <AppText variant="body" color={theme.mutedTextColor} align="center">
            {emptyMessage ?? 'Nothing here yet.'}
          </AppText>
          {props.emptyAction ? <Button title={props.emptyAction.label} onPress={props.emptyAction.onPress} style={styles.emptyButton} /> : null}
        </View>
      ) : null}

      {/* Top: category selector */}
      <View style={styles.top} pointerEvents="box-none">
        <View ref={coachRef('home.top')} collapsable={false} style={styles.topRow} pointerEvents="box-none">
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
        <PressableScale
          onPress={props.onOpenLanguage}
          hapticStyle="selection"
          accessibilityLabel={`Language: ${props.languageLabel}. Change language`}
          style={[styles.pill, { backgroundColor: theme.isLight ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.14)' }]}
        >
          <Languages size={15} color={theme.textColor} />
          <AppText variant="label" color={theme.textColor}>
            {props.languageLabel}
          </AppText>
        </PressableScale>
        </View>
      </View>

      {/* Bottom: swipe hint + actions */}
      <View style={styles.bottom} pointerEvents="box-none">
        <View style={styles.hintSlot}>{index === 0 && items.length > 1 ? <SwipeHint color={theme.mutedTextColor} /> : null}</View>
        {current ? (
          <View style={styles.actions} ref={coachRef('home.actions')} collapsable={false}>
            <Labeled text="Theme" theme={theme}>
              <RoundAction label="Change background" theme={theme} onPress={props.onOpenThemes} icon={<Palette size={22} color={theme.textColor} />} />
            </Labeled>
            <Labeled text="Write" theme={theme}>
              <RoundAction label="Write your own affirmation" theme={theme} onPress={props.onAddCustom} icon={<PenLine size={21} color={theme.textColor} />} />
            </Labeled>
            <Labeled text={isFavorite ? 'Saved' : 'Save'} theme={theme}>
              <FavoriteButton theme={theme} active={isFavorite} onPress={() => props.onToggleFavorite(current)} />
            </Labeled>
            <Labeled text="Chant" theme={theme}>
              <RoundAction label="Chant this affirmation" theme={theme} onPress={() => props.onChant(current)} icon={<Target size={22} color={theme.textColor} />} />
            </Labeled>
            <Labeled text="Share" theme={theme}>
              <RoundAction label="Share affirmation" theme={theme} onPress={() => props.onShare(current)} icon={<Share2 size={21} color={theme.textColor} />} />
            </Labeled>
          </View>
        ) : null}
      </View>
    </View>
  );
}

interface FeedPageProps {
  item: FeedItem;
  upsell: AffirmationFeedProps['upsell'];
  text: string;
  focused: boolean;
  height: number;
  font: AffirmationFont;
  theme: BackgroundTheme;
  transparent: boolean;
  holding: SharedValue<number>;
  onDoubleTap: (key: string) => void;
}

/** One full-height page. Memoized, with a stable gesture, so swiping stays light. */
const FeedPage = memo(function FeedPage({ item, upsell, text, focused, height, font, theme, transparent, holding, onDoubleTap }: FeedPageProps) {
  const key = item.key;
  const doubleTap = useMemo(
    () =>
      Gesture.Tap()
        .numberOfTaps(2)
        .maxDelay(280)
        .onEnd(() => {
          scheduleOnRN(onDoubleTap, key);
        }),
    [key, onDoubleTap],
  );

  if (upsell) {
    return (
      <View style={[styles.page, styles.upsell, { height }]}>
        <View style={[styles.crown, { backgroundColor: theme.isLight ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.18)' }]}>
          <Crown size={28} color={theme.textColor} />
        </View>
        <AppText variant="title" align="center" color={theme.textColor}>
          {upsell.title}
        </AppText>
        <AppText variant="body" align="center" color={theme.mutedTextColor}>
          {upsell.body}
        </AppText>
        <Button title={upsell.cta} variant="gold" onPress={upsell.onPress} style={styles.upsellButton} />
      </View>
    );
  }

  return (
    <GestureDetector gesture={doubleTap}>
      <View style={[styles.page, { height }]} accessibilityHint="Double tap to save">
        {item.affirmation.custom ? (
          <View style={[styles.ownTag, { backgroundColor: theme.isLight ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.14)' }]}>
            <PenLine size={12} color={theme.mutedTextColor} />
            <AppText variant="caption" color={theme.mutedTextColor}>
              Written by you
            </AppText>
          </View>
        ) : null}
        <RevealOnFocus focused={focused} holding={holding}>
          <AffirmationText text={text} font={font} color={theme.textColor} shadow={transparent && !theme.isLight} />
        </RevealOnFocus>
        {focused ? <HoldToAffirm theme={theme} holding={holding} /> : <View style={styles.holdSpacer} />}
      </View>
    </GestureDetector>
  );
});

/** Icon button with a small caption underneath, so every action is self-explanatory. */
function Labeled({ text, theme, children }: { text: string; theme: BackgroundTheme; children: React.ReactNode }) {
  return (
    <View style={styles.labeled}>
      {children}
      <AppText variant="caption" color={theme.mutedTextColor} style={styles.actionLabel} importantForAccessibility="no" accessibilityElementsHidden>
        {text}
      </AppText>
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
  cardClear: { borderRadius: 0 },
  page: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xxl, paddingTop: spacing.xxl, paddingBottom: spacing.xxxl + spacing.xxl + spacing.md },
  upsell: { gap: spacing.md, paddingBottom: spacing.xl },
  holdSpacer: { height: 52 + 22 + 6 + 16 },
  crown: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  upsellButton: { alignSelf: 'stretch', marginTop: spacing.sm },
  empty: { alignItems: 'center', justifyContent: 'center', padding: spacing.xxl, gap: spacing.md },
  emptyButton: { alignSelf: 'stretch' },
  top: { position: 'absolute', top: spacing.lg, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center' },
  topRow: { flexDirection: 'row', gap: spacing.xs },
  ownTag: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radii.pill, marginBottom: spacing.md },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radii.pill,
  },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: spacing.md, alignItems: 'center', gap: spacing.sm },
  hintSlot: { height: 28, justifyContent: 'flex-end' },
  hint: { alignItems: 'center' },
  actions: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xs },
  labeled: { alignItems: 'center', gap: 4, minWidth: 56 },
  actionLabel: { fontSize: 11, lineHeight: 14 },
  round: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  roundLarge: { width: 58, height: 58, borderRadius: 29 },
});
