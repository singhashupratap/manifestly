import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useShallow } from 'zustand/react/shallow';
import { ScreenBackdrop } from '@/components/backgrounds/ScreenBackdrop';
import { AffirmationFeed } from '@/components/affirmation/AffirmationFeed';
import { CategorySheet, type FeedChoice } from '@/components/home/CategorySheet';
import { CustomAffirmationSheet } from '@/components/home/CustomAffirmationSheet';
import { LanguageSheet } from '@/components/home/LanguageSheet';
import { GratitudeSheet } from '@/components/home/GratitudeSheet';
import { RitualCard } from '@/components/home/RitualCard';
import { StreakBadge } from '@/components/home/StreakBadge';
import { StreakSheet } from '@/components/home/StreakSheet';
import { useTabBarSpace } from '@/components/navigation/TabBar';
import { CoachTarget, CoachTour, type CoachStep } from '@/components/tour/CoachTour';
import { AppText, PressableScale } from '@/components/ui';
import { TAB_ROUTES } from '@/constants/routes';
import { Crown } from 'lucide-react-native';
import { radii, spacing } from '@/constants/theme';
import { categoriesForGoals, getCategory } from '@/data/affirmations';
import { languageMeta, localizedText } from '@/data/i18n';
import { buildFeed, type FeedSource } from '@/features/affirmationFeed';
import { FREE_LIMITS, canUseCategory, hasPro, dailyAffirmationLimit, shouldShowMilestoneUpsell, visibleCustomAffirmations } from '@/features/gating';
import { useActiveTheme } from '@/hooks/useActiveTheme';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useCustomTranslations } from '@/hooks/useCustomTranslations';
import { useEntitlement } from '@/hooks/useEntitlement';
import { openPaywall, useGate } from '@/hooks/useGate';
import { useShareAffirmation } from '@/hooks/useShareAffirmation';
import { greetingFor, toDayKey } from '@/lib/dates';
import { personalize } from '@/lib/text';
import { maybeAskForReview } from '@/services/review';
import { haptic } from '@/services/haptics';
import { toAffirmation, useAffirmationStore } from '@/store/useAffirmationStore';
import { selectDisplayStreak, selectTodayRitual, useProgressStore } from '@/store/useProgressStore';
import { useUserStore } from '@/store/useUserStore';
import type { Affirmation, RitualStep } from '@/types';

/** Seconds a card must stay on screen to count as "read". */
const READ_DWELL_MS = 4000;

/** Screen 5 — Home dashboard ("Today"). */
export default function Home() {
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const { colors, backdrop } = useAppTheme();
  const theme = useActiveTheme();
  const { tier } = useEntitlement();
  const guard = useGate();

  const firstName = useUserStore((s) => s.profile.firstName);
  const goals = useUserStore((s) => s.profile.goals);
  const font = useUserStore((s) => s.preferences.affirmationFont);
  const feedCategories = useUserStore((s) => s.preferences.feedCategories);
  const language = useUserStore((s) => s.preferences.affirmationLanguage);
  useCustomTranslations(language);
  const grammarForm = useUserStore((s) => s.preferences.grammarForm);
  const customRaw = useAffirmationStore((s) => s.custom);
  const custom = useMemo(() => customRaw.slice(0, visibleCustomAffirmations(tier)).map(toAffirmation), [customRaw, tier]);

  const ritual = useProgressStore(useShallow(selectTodayRitual));
  const streak = useProgressStore(selectDisplayStreak);
  const favorites = useProgressStore((s) => s.favorites);
  const streakNotice = useProgressStore((s) => s.streakNotice);
  const [streakOpen, setStreakOpen] = useState(false);

  // Restore a single chosen category across launches; anything else is the goal-based mix.
  const [choice, setChoice] = useState<FeedChoice>(() => {
    const [only] = feedCategories;
    const isGoalMix = feedCategories.every((c) => c === 'everyday' || (goals as string[]).includes(c));
    return feedCategories.length === 1 && !isGoalMix ? { kind: 'category', id: only } : { kind: 'mix' };
  });
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [gratitudeOpen, setGratitudeOpen] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [languageOpen, setLanguageOpen] = useState(false);
  const textFor = useCallback((a: Affirmation) => localizedText(a, language, grammarForm), [language, grammarForm]);
  const { share, element: shareElement } = useShareAffirmation(theme, font);

  const day = toDayKey();
  const source: FeedSource = useMemo(() => {
    if (choice.kind === 'favorites') return { kind: 'favorites', ids: favorites };
    if (choice.kind === 'custom') return { kind: 'custom' };
    if (choice.kind === 'category') return { kind: 'mix', categories: [choice.id] };
    return { kind: 'mix', categories: categoriesForGoals(goals) };
  }, [choice, favorites, goals]);
  // Favourites are read once per open so un-hearting a card doesn't yank it from under the user.
  const favoritesKey = choice.kind === 'favorites' ? 'fav' : 'feed';
  const fullFeed = useMemo(
    () => buildFeed(source, tier, day, custom),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [favoritesKey, choice, goals, tier, day, custom],
  );
  // Free plan: today's first 10 affirmations, then an "unlock unlimited" page. Favourites stay unlimited.
  // The user's own affirmations never count toward the limit.
  const baseLimit = choice.kind === 'mix' || choice.kind === 'category' ? dailyAffirmationLimit(tier) : null;
  const limit = baseLimit === null ? null : baseLimit + custom.length;
  const limited = limit !== null && fullFeed.length > limit;
  const items = useMemo(() => (limited ? fullFeed.slice(0, limit) : fullFeed), [fullFeed, limited, limit]);
  const upsell = useMemo(
    () =>
      limited
        ? {
            title: firstName ? `That's today's ${FREE_LIMITS.dailyAffirmations}, ${firstName}` : `That's today's ${FREE_LIMITS.dailyAffirmations}`,
            body: 'New free affirmations arrive tomorrow. Go Pro for unlimited affirmations in every category, today.',
            cta: 'Unlock unlimited',
            onPress: () => openPaywall('dailyLimit'),
          }
        : null,
    [limited, firstName],
  );

  const categoryLabel =
    choice.kind === 'favorites'
      ? 'Favourites'
      : choice.kind === 'custom'
        ? 'My Affirmations'
        : choice.kind === 'category'
          ? getCategory(choice.id).title
          : 'My Mix';

  const completeStep = useCallback(
    (step: RitualStep) => {
      const { ritualJustCompleted } = useProgressStore.getState().completeRitualStep(step);
      if (!ritualJustCompleted) return;
      haptic.success();
      // Celebrate the full ritual with a Pro offer — at most once every few days.
      const user = useUserStore.getState();
      if (shouldShowMilestoneUpsell(tier, user.onboarding.lastUpsellAt)) {
        user.markUpsellShown();
        setTimeout(() => openPaywall('milestone'), 1200);
      } else if (!useProgressStore.getState().streakNotice) {
        // A happy moment with nothing else on screen: a good time to ask for a rating.
        maybeAskForReview('ritualComplete');
      }
    },
    [tier],
  );

  // Reading counts after a short dwell on the card while Home is focused.
  useFocusEffect(
    useCallback(() => {
      if (ritual.affirmation) return undefined;
      const t = setTimeout(() => completeStep('affirmation'), READ_DWELL_MS);
      return () => clearTimeout(t);
    }, [ritual.affirmation, completeStep]),
  );

  const onPageViewed = useCallback(
    (index: number) => {
      useProgressStore.getState().recordAffirmationViewed();
      if (index > 0) completeStep('affirmation');
    },
    [completeStep],
  );

  const onStepPress = (step: RitualStep) => {
    if (step === 'affirmation') completeStep('affirmation');
    else if (step === 'audio') router.navigate(TAB_ROUTES.audio);
    else setGratitudeOpen(true);
  };

  const onChoose = (next: FeedChoice) => {
    if (next.kind === 'custom' && custom.length === 0) {
      setCategoriesOpen(false);
      setCustomOpen(true);
      return;
    }
    if (next.kind === 'category') {
      const gate = canUseCategory(tier, next.id);
      if (!gate.allowed) {
        setCategoriesOpen(false);
        guard(gate);
        return;
      }
      useUserStore.getState().setFeedCategories([next.id]);
    } else if (next.kind === 'mix') {
      const allowed = categoriesForGoals(goals).filter((c) => canUseCategory(tier, c).allowed);
      useUserStore.getState().setFeedCategories(allowed);
    }
    setChoice(next);
    setCategoriesOpen(false);
  };

  const onToggleFavorite = (a: Affirmation) => {
    useProgressStore.getState().toggleFavorite(a.id);
  };

  const pro = hasPro(tier);
  const tourSteps: CoachStep[] = [
    {
      title: `Welcome${firstName ? `, ${firstName}` : ''} ✨`,
      body: 'Here is a 30-second tour of your buttons, so you know exactly what each one does.',
    },
    {
      target: 'home.ritual',
      title: 'Your daily 5-minute ritual',
      body: 'Read an affirmation, listen to audio and write one gratitude. Tap a step to do it. Finish all 3 every day.',
    },
    {
      target: 'home.streak',
      title: 'Your streak 🔥',
      body: 'How many days in a row you did your ritual. Tap it to see your progress. One missed day a week is forgiven.',
    },
    {
      target: 'home.feed',
      title: 'Swipe up for the next one',
      body: 'Read each affirmation slowly, out loud if you can, and feel it as already true.',
    },
    {
      target: 'home.top',
      title: 'Choose what you read',
      body: '“My Mix” follows your goals. Tap it to pick a category, your favourites or your own affirmations. The language button switches to Hindi and more.',
    },
    {
      target: 'home.actions',
      title: 'Your action buttons',
      body: '🎨 Theme: change the background\n✏️ Write: add your own affirmation\n❤️ Save: keep it in favourites\n🎯 Chant: repeat it with a counter (like a mala)\n📤 Share: send it as a picture',
    },
    {
      target: 'tabbar',
      title: 'More to explore',
      body: '🎧 Audio: record your own voice and meditate\n✨ Vision: your vision board and Mind Movie\n👤 Profile: reminders, themes and your plan',
    },
    ...(pro
      ? []
      : [
          {
            target: 'home.pro',
            title: 'Unlock everything with Pro 👑',
            body: 'Unlimited affirmations, your Wishes board, Mind Movie and every meditation. Tap here any time to see Pro.',
          },
        ]),
  ];
  const tourEnabled = !(categoriesOpen || gratitudeOpen || customOpen || languageOpen || streakOpen || streakNotice);

  const greeting = `${greetingFor()}${firstName ? `, ${firstName}` : ''}`;
  const dateLabel = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingTop: insets.top + spacing.sm, paddingBottom: tabSpace }]}>
      <ScreenBackdrop />
      <Animated.View entering={FadeInDown.duration(400)} style={styles.header}>
        <View style={styles.flex}>
          <AppText variant="overline" tone="subtle">
            {dateLabel}
          </AppText>
          <AppText variant="title" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} accessibilityRole="header">
            {greeting}
          </AppText>
        </View>
        {!pro ? (
          <CoachTarget id="home.pro">
            <PressableScale
              onPress={() => openPaywall('profile')}
              hapticStyle="selection"
              accessibilityRole="button"
              accessibilityLabel="See Manifestly Pro"
              style={[styles.proPill, { backgroundColor: colors.goldSoft, borderColor: colors.gold }]}
            >
              <Crown size={15} color={colors.gold} />
              <AppText variant="label" color={colors.gold}>
                Pro
              </AppText>
            </PressableScale>
          </CoachTarget>
        ) : null}
        <CoachTarget id="home.streak">
          <StreakBadge days={streak} onPress={() => setStreakOpen(true)} />
        </CoachTarget>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(80).duration(400)}>
        <CoachTarget id="home.ritual">
          <RitualCard ritual={ritual} onStepPress={onStepPress} />
        </CoachTarget>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(160).duration(400)} style={styles.feed}>
        <CoachTarget id="home.feed" style={styles.flex}>
        <AffirmationFeed
          items={items}
          theme={theme}
          transparent={!!backdrop}
          font={font}
          firstName={firstName}
          favorites={favorites}
          categoryLabel={categoryLabel}
          emptyMessage={
            choice.kind === 'favorites'
              ? 'Tap the heart on any affirmation to save it here.'
              : choice.kind === 'custom'
                ? 'Write an affirmation in your own words. It will appear here and at the top of your feed.'
                : undefined
          }
          emptyAction={choice.kind === 'custom' ? { label: 'Write my affirmation', onPress: () => setCustomOpen(true) } : undefined}
          textFor={textFor}
          languageLabel={languageMeta(language).short}
          onOpenLanguage={() => setLanguageOpen(true)}
          onAddCustom={() => setCustomOpen(true)}
          onChant={(a) => router.push({ pathname: '/chant', params: { id: a.id } })}
          onToggleFavorite={onToggleFavorite}
          onShare={(a) => share(personalize(textFor(a), firstName))}
          onOpenThemes={() => router.push('/theme-studio')}
          onOpenCategories={() => setCategoriesOpen(true)}
          onPageViewed={onPageViewed}
          upsell={upsell}
        />
        </CoachTarget>
      </Animated.View>

      <CategorySheet
        visible={categoriesOpen}
        onClose={() => setCategoriesOpen(false)}
        tier={tier}
        current={choice}
        favoritesCount={favorites.length}
        customCount={custom.length}
        onChoose={onChoose}
      />
      <StreakSheet
        visible={streakOpen || streakNotice !== null}
        mode={streakOpen ? 'details' : streakNotice?.kind ?? 'details'}
        onClose={() => {
          const notice = useProgressStore.getState().streakNotice;
          setStreakOpen(false);
          useProgressStore.getState().clearStreakNotice();
          if (notice?.kind === 'milestone') maybeAskForReview('streakMilestone');
        }}
      />
      <GratitudeSheet
        visible={gratitudeOpen}
        onClose={() => setGratitudeOpen(false)}
        onComplete={() => {
          setGratitudeOpen(false);
          completeStep('gratitude');
        }}
      />
      <CustomAffirmationSheet visible={customOpen} onClose={() => setCustomOpen(false)} tier={tier} />
      <LanguageSheet visible={languageOpen} onClose={() => setLanguageOpen(false)} />
      {shareElement}
      <CoachTour id="home" steps={tourSteps} enabled={tourEnabled} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: spacing.md, gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.xs },
  flex: { flex: 1 },
  feed: { flex: 1 },
  proPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm,
    paddingVertical: 7,
    borderRadius: radii.pill,
    borderWidth: 1,
  },
});
