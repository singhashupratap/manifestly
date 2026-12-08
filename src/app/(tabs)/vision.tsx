import { useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Camera, Check, ChevronDown, Clapperboard, Crown, ImagePlus, Pencil, Plus, Trash2 } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useShallow } from 'zustand/react/shallow';
import { ScreenBackdrop } from '@/components/backgrounds/ScreenBackdrop';
import { JournalCalendar, monthOf } from '@/components/journal/JournalCalendar';
import { JournalEditor } from '@/components/journal/JournalEditor';
import { JournalInsights } from '@/components/journal/JournalInsights';
import { useTabBarSpace } from '@/components/navigation/TabBar';
import { CoachTarget, CoachTour, coachRef, type CoachStep } from '@/components/tour/CoachTour';
import { AppText, BottomSheet, Button, PressableScale, SegmentedControl } from '@/components/ui';
import { BoardNameSheet } from '@/components/vision/BoardNameSheet';
import { VisionGrid } from '@/components/vision/VisionGrid';
import { VisionItemSheet } from '@/components/vision/VisionItemSheet';
import { fontFamilies, radii, spacing } from '@/constants/theme';
import { VISION_CATEGORIES } from '@/data/goals';
import { FREE_LIMITS, canAddBoard, canAddPhoto, canPlayMindMovie, canUseVisionCategory, isProVisionCategory, canViewJournalDay, hasPro, remainingPhotoSlots } from '@/features/gating';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useEntitlement } from '@/hooks/useEntitlement';
import { useGate } from '@/hooks/useGate';
import { toDayKey } from '@/lib/dates';
import { createId } from '@/lib/id';
import { haptic } from '@/services/haptics';
import { deleteMedia, persistFile } from '@/services/mediaFiles';
import { selectEntryList, useJournalStore } from '@/store/useJournalStore';
import { selectActiveBoard, selectAllVisionItems, useVisionStore } from '@/store/useVisionStore';
import type { VisionCategory, VisionItem } from '@/types';

type Tab = 'board' | 'journal';
const TABS: { value: Tab; label: string }[] = [
  { value: 'board', label: 'Vision Board' },
  { value: 'journal', label: 'Journal' },
];
/** The "made it by hand?" tip shows until a board has this many photos. */
const H_PAD = spacing.lg;

/** Screen 8 — Vision board (masonry + Mind Movie) and quick journal with calendar. */
export default function VisionScreen() {
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const { colors } = useAppTheme();
  const { tier } = useEntitlement();
  const guard = useGate();
  const [tab, setTab] = useState<Tab>('board');

  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingTop: insets.top + spacing.sm }]}>
      <ScreenBackdrop />
      <View style={styles.header}>
        <AppText variant="title" accessibilityRole="header">
          {tab === 'board' ? 'See It' : 'Feel It'}
        </AppText>
        <AppText variant="caption" tone="muted">
          {tab === 'board' ? 'Picture the life you are calling in.' : 'A few lines a day keeps your intentions alive.'}
        </AppText>
      </View>
      <View style={styles.segment}>
        <CoachTarget id="vision.segment">
          <SegmentedControl options={TABS} value={tab} onChange={setTab} />
        </CoachTarget>
      </View>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: tabSpace + spacing.lg }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
      >
        {tab === 'board' ? <BoardTab tier={tier} guard={guard} /> : <JournalTab tier={tier} guard={guard} />}
      </ScrollView>
      <CoachTour id="vision" steps={visionTour(hasPro(tier))} enabled={tab === 'board'} />
    </View>
  );
}

function visionTour(pro: boolean): CoachStep[] {
  return [
    {
      target: 'vision.movie',
      title: 'Your Mind Movie 🎬',
      body: `Your photos and words play like a short film with music. Watch it every morning and feel your dreams as real.${pro ? '' : ' (Pro feature: the crown means Pro.)'}`,
    },
    {
      target: 'vision.add',
      title: 'Add your dream photos',
      body: 'Add pictures of your dream home, car, travel and more. Tap any photo afterwards to write your own words on it.',
    },
    {
      target: 'vision.tabs',
      title: 'Sort by category',
      body: 'Tap a category to see only those photos, and tap it again to see all. 🌠 Wishes is for anything else you wish for.',
    },
    {
      target: 'vision.segment',
      title: 'Your journal ✍️',
      body: 'Switch to Journal to write a few lines of gratitude every day. It also completes your daily ritual.',
    },
  ];
}

type TabProps = { tier: ReturnType<typeof useEntitlement>['tier']; guard: ReturnType<typeof useGate> };

function BoardTab({ tier, guard }: TabProps) {
  const { colors } = useAppTheme();
  const boards = useVisionStore((s) => s.boards);
  const board = useVisionStore(selectActiveBoard);
  const allItems = useVisionStore(useShallow(selectAllVisionItems));
  const [filter, setFilter] = useState<VisionCategory | null>(null);
  const [editing, setEditing] = useState<VisionItem | null>(null);
  /** New photos waiting for their words, written one after another right after adding. */
  const [queue, setQueue] = useState<{ ids: string[]; index: number } | null>(null);
  const [boardSheet, setBoardSheet] = useState<'create' | 'rename' | null>(null);
  const [importing, setImporting] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const items = filter ? board.items.filter((i) => i.category === filter) : board.items;
  const pro = hasPro(tier);
  const atLimit = !canAddPhoto(tier, board.items.length).allowed;

  const addPhotos = async () => {
    if (!guard(canAddPhoto(tier, board.items.length))) return;
    const slots = remainingPhotoSlots(tier, board.items.length);
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: Number.isFinite(slots) ? slots : 0,
      quality: 0.8,
      orderedSelection: true,
    });
    if (result.canceled || result.assets.length === 0) return;
    setImporting(true);
    const created: VisionItem[] = [];
    try {
      for (const asset of result.assets) {
        const id = createId();
        const uri = await persistFile(asset.uri, 'vision', id, '.jpg');
        created.push({
          id,
          uri,
          width: asset.width,
          height: asset.height,
          category: filter ?? 'career',
          caption: '',
          createdAt: new Date().toISOString(),
        });
      }
    } catch {
      Alert.alert('Could not add photos', 'Some photos could not be saved. Please try again.');
    } finally {
      setImporting(false);
    }
    if (created.length === 0) return;
    const res = useVisionStore.getState().addItems(board.id, created);
    created.slice(res.added).forEach((i) => deleteMedia(i.uri));
    if (res.added > 0) haptic.success();
    if (res.rejected > 0) guard(res);
    else if (res.added > 0) {
      const ids = created.slice(0, res.added).map((i) => i.id);
      setQueue({ ids, index: 0 });
      setEditing(findItem(ids[0]));
    }
  };

  const findItem = (id: string) => useVisionStore.getState().boards.find((b) => b.id === board.id)?.items.find((i) => i.id === id) ?? null;

  /** Moves to the next new photo, or closes the editor. */
  const nextOrClose = () => {
    if (queue && queue.index + 1 < queue.ids.length) {
      const index = queue.index + 1;
      setQueue({ ...queue, index });
      setEditing(findItem(queue.ids[index]));
      return;
    }
    setQueue(null);
    setEditing(null);
  };

  const closeEditor = () => {
    setQueue(null);
    setEditing(null);
  };

  const playMovie = () => {
    if (!guard(canPlayMindMovie(tier))) return;
    if (allItems.length === 0) {
      Alert.alert('Add a photo first', 'Your Mind Movie plays the photos from your vision boards.');
      return;
    }
    router.push('/mind-movie');
  };

  const newBoard = () => {
    setPickerOpen(false);
    if (!guard(canAddBoard(tier, boards.length))) return;
    setBoardSheet('create');
  };

  const deleteBoard = () => {
    setPickerOpen(false);
    Alert.alert(boards.length > 1 ? 'Delete this board?' : 'Clear this board?', 'Its photos will be permanently removed.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: boards.length > 1 ? 'Delete' : 'Clear',
        style: 'destructive',
        onPress: () => useVisionStore.getState().deleteBoard(board.id).forEach((i) => deleteMedia(i.uri)),
      },
    ]);
  };

  const photoCount = (n: number) => `${n} ${n === 1 ? 'photo' : 'photos'}`;

  return (
    <>
      {board.items.length > 0 ? (
      <CoachTarget id="vision.movie">
      <Button
        title="Play Mind Movie"
        variant={pro ? 'primary' : 'gold'}
        icon={pro ? <Clapperboard size={20} color={colors.onPrimary} /> : <Crown size={20} color="#3A2A05" />}
        onPress={playMovie}
        accessibilityHint="Plays your vision photos as a slideshow with your affirmations and music"
      />
      </CoachTarget>
      ) : null}

      <View style={styles.boardRow}>
        <PressableScale
          onPress={() => setPickerOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={`Board: ${board.title}, ${photoCount(board.items.length)}. Switch or manage boards`}
          style={[styles.boardButton, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <View style={styles.flex}>
            <AppText variant="overline" tone="subtle">
              {boards.length > 1 ? `Board ${boards.findIndex((b) => b.id === board.id) + 1} of ${boards.length}` : 'Your board'}
            </AppText>
            <AppText variant="heading" numberOfLines={1}>
              {board.title}
            </AppText>
          </View>
          <AppText variant="caption" tone="muted">
            {photoCount(board.items.length)}
          </AppText>
          <ChevronDown size={18} color={colors.textMuted} />
        </PressableScale>
        <CoachTarget id="vision.add" style={styles.addTarget}>
        <PressableScale
          onPress={addPhotos}
          disabled={importing}
          accessibilityRole="button"
          accessibilityLabel="Add photos"
          style={[styles.addButton, { backgroundColor: colors.primary }]}
        >
          <ImagePlus size={20} color={colors.onPrimary} />
          <AppText variant="label" color={colors.onPrimary}>
            Add
          </AppText>
        </PressableScale>
        </CoachTarget>
      </View>

      {board.items.length > 0 ? (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabsScroll}
        contentContainerStyle={styles.tabs}
        accessibilityRole="tablist"
        ref={coachRef('vision.tabs')}
        collapsable={false}
      >
        {VISION_CATEGORIES.map((c) => {
          const selected = filter === c.id;
          const proOnly = isProVisionCategory(c.id);
          const locked = proOnly && !pro;
          return (
            <PressableScale
              key={c.id}
              onPress={() => {
                if (!guard(canUseVisionCategory(tier, c.id))) return;
                setFilter(filter === c.id ? null : c.id);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={proOnly ? `${c.title}, Pro` : c.title}
              accessibilityHint={
                locked ? 'Pro only. Opens Manifestly Pro' : selected ? 'Tap again to show every photo' : `Show only ${c.title} photos`
              }
              hapticStyle="selection"
              style={[
                styles.tab,
                {
                  backgroundColor: selected ? colors.primarySoft : locked ? colors.goldSoft : colors.surface,
                  borderColor: selected ? colors.primary : proOnly ? colors.gold : colors.border,
                },
              ]}
            >
              <AppText style={styles.tabEmoji}>{c.emoji}</AppText>
              <AppText variant="caption" numberOfLines={1} color={selected ? colors.primary : colors.text} style={styles.tabLabel}>
                {c.title}
              </AppText>
              {proOnly && !pro ? <Crown size={12} color={colors.gold} /> : null}
            </PressableScale>
          );
        })}
      </ScrollView>
      ) : null}

      {!pro && board.items.length > 0 ? (
        <PressableScale
          onPress={() => guard({ allowed: false, reason: 'photoLimit' })}
          accessibilityRole="button"
          accessibilityLabel={`${Math.min(board.items.length, FREE_LIMITS.maxPhotosPerBoard)} of ${FREE_LIMITS.maxPhotosPerBoard} free photos used. Go Pro for unlimited photos`}
          style={[styles.usage, { backgroundColor: atLimit ? colors.goldSoft : colors.surface, borderColor: atLimit ? colors.gold : colors.border }]}
        >
          <View style={styles.dots}>
            {Array.from({ length: FREE_LIMITS.maxPhotosPerBoard }, (_, i) => (
              <View key={i} style={[styles.dot, { backgroundColor: i < board.items.length ? colors.primary : colors.border }]} />
            ))}
          </View>
          <AppText variant="caption" tone="muted" style={styles.flex}>
            {atLimit
              ? `Free board is full (${FREE_LIMITS.maxPhotosPerBoard} photos)`
              : `${Math.min(board.items.length, FREE_LIMITS.maxPhotosPerBoard)} of ${FREE_LIMITS.maxPhotosPerBoard} free photos used`}
          </AppText>
          <Crown size={14} color={colors.gold} />
          <AppText variant="label" color={colors.gold}>
            Unlimited
          </AppText>
        </PressableScale>
      ) : null}

      {importing ? (
        <AppText variant="caption" tone="primary">
          Adding your photos…
        </AppText>
      ) : null}

      {board.items.length > 0 ? (
        <VisionGrid items={items} onAdd={addPhotos} onOpen={setEditing} showAdd={!importing} locked={atLimit} horizontalPadding={H_PAD} />
      ) : (
        <View style={[styles.hero, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={[styles.heroIcon, { backgroundColor: colors.primarySoft }]}>
            <ImagePlus size={30} color={colors.primary} />
          </View>
          <AppText variant="title" align="center" style={styles.heroTitle}>
            Start your vision board
          </AppText>
          <AppText variant="body" tone="muted" align="center">
            Add photos of the home, travels, career and love you are calling in. Write your own words on them and look at them daily.
          </AppText>
          <Button title="Add your first photo" icon={<ImagePlus size={18} color={colors.onPrimary} />} onPress={addPhotos} loading={importing} style={styles.heroButton} />
          <PressableScale onPress={addPhotos} disabled={importing} accessibilityRole="button" style={styles.heroLink} hapticStyle="selection">
            <Camera size={15} color={colors.primary} />
            <AppText variant="label" tone="primary">
              Made one by hand? Snap a photo of it
            </AppText>
          </PressableScale>
        </View>
      )}

      <VisionItemSheet
        item={editing}
        progressLabel={queue && queue.ids.length > 1 ? `Photo ${queue.index + 1} of ${queue.ids.length}` : undefined}
        hasNext={!!queue && queue.index + 1 < queue.ids.length}
        onClose={closeEditor}
        onSave={(patch) => {
          if (editing) useVisionStore.getState().updateItem(board.id, editing.id, patch);
          haptic.light();
          nextOrClose();
        }}
        onDelete={() => {
          if (!editing) return;
          const removed = useVisionStore.getState().removeItem(board.id, editing.id);
          deleteMedia(removed?.uri);
          nextOrClose();
        }}
      />
      <BottomSheet visible={pickerOpen} onClose={() => setPickerOpen(false)} title="Vision boards" subtitle="One board per dream works great: home, travel, career…">
        <ScrollView style={styles.sheetScroll} contentContainerStyle={styles.sheetList}>
          {boards.map((b) => {
            const selected = b.id === board.id;
            return (
              <PressableScale
                key={b.id}
                onPress={() => {
                  useVisionStore.getState().setActiveBoard(b.id);
                  setPickerOpen(false);
                }}
                hapticStyle="selection"
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={b.title}
                style={[styles.sheetRow, { backgroundColor: selected ? colors.primarySoft : colors.surface, borderColor: selected ? colors.primary : colors.border }]}
              >
                <View style={styles.flex}>
                  <AppText variant="bodyMedium">{b.title}</AppText>
                  <AppText variant="caption" tone="muted">
                    {photoCount(b.items.length)}
                  </AppText>
                </View>
                {selected ? <Check size={18} color={colors.primary} /> : null}
              </PressableScale>
            );
          })}
          <Button
            title="New board"
            variant="outline"
            size="md"
            icon={canAddBoard(tier, boards.length).allowed ? <Plus size={18} color={colors.text} /> : <Crown size={18} color={colors.gold} />}
            onPress={newBoard}
          />
          <View style={styles.sheetActions}>
            <Button
              title="Rename"
              variant="secondary"
              size="md"
              style={styles.flex}
              icon={<Pencil size={16} color={colors.text} />}
              onPress={() => {
                setPickerOpen(false);
                setBoardSheet('rename');
              }}
            />
            <Button
              title={boards.length > 1 ? 'Delete' : 'Clear'}
              variant="secondary"
              size="md"
              style={styles.flex}
              icon={<Trash2 size={16} color={colors.text} />}
              onPress={deleteBoard}
            />
          </View>
        </ScrollView>
      </BottomSheet>
      <BoardNameSheet
        visible={boardSheet !== null}
        mode={boardSheet ?? 'create'}
        initialTitle={boardSheet === 'rename' ? board.title : ''}
        onClose={() => setBoardSheet(null)}
        onSubmit={(title) => {
          if (boardSheet === 'rename') useVisionStore.getState().renameBoard(board.id, title);
          else guard(useVisionStore.getState().createBoard(title));
          setBoardSheet(null);
        }}
      />
    </>
  );
}

function JournalTab({ tier, guard }: TabProps) {
  const today = toDayKey();
  const entries = useJournalStore(useShallow(selectEntryList));
  const [selected, setSelected] = useState(today);
  const [month, setMonth] = useState(monthOf(today));
  const entryDays = useMemo(() => new Set(entries.map((e) => e.date)), [entries]);
  const isLocked = (day: string) => !canViewJournalDay(tier, day, today).allowed;

  const select = (day: string) => {
    if (!guard(canViewJournalDay(tier, day, today))) return;
    setSelected(day);
  };

  return (
    <>
      <JournalCalendar
        month={month}
        onChangeMonth={setMonth}
        selected={selected}
        onSelect={select}
        entryDays={entryDays}
        isLocked={isLocked}
        today={today}
      />
      {!hasPro(tier) ? (
        <AppText variant="caption" tone="muted" align="center">
          Free plan shows the last {FREE_LIMITS.journalHistoryDays} days. Older entries are kept safe for when you go Pro.
        </AppText>
      ) : null}
      <JournalEditor day={selected} today={today} />
      <JournalInsights entries={entries} today={today} />
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { paddingHorizontal: H_PAD, gap: 2 },
  segment: { paddingHorizontal: H_PAD, paddingTop: spacing.md, paddingBottom: spacing.sm },
  content: { paddingHorizontal: H_PAD, paddingTop: spacing.sm, gap: spacing.md },
  boardRow: { flexDirection: 'row', alignItems: 'stretch', gap: spacing.sm },
  boardButton: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radii.xl, borderWidth: 1 },
  addTarget: { alignSelf: 'stretch' },
  addButton: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.md, borderRadius: radii.xl },
  flex: { flex: 1 },
  usage: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.xs, paddingHorizontal: spacing.md, borderRadius: radii.pill, borderWidth: 1 },
  dots: { flexDirection: 'row', gap: 4 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  tabsScroll: { marginHorizontal: -H_PAD },
  tabs: { flexDirection: 'row', gap: spacing.xs, paddingHorizontal: H_PAD },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    borderWidth: 1,
  },
  hero: { alignItems: 'center', gap: spacing.sm, padding: spacing.xl, borderRadius: radii.xxl, borderWidth: 1 },
  heroIcon: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xs },
  heroTitle: { fontSize: 24, lineHeight: 30 },
  heroButton: { alignSelf: 'stretch', marginTop: spacing.sm },
  heroLink: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: spacing.xs },
  tabEmoji: { fontSize: 15, lineHeight: 20 },
  tabLabel: { fontFamily: fontFamilies.sansSemiBold },
  sheetScroll: { flexGrow: 0 },
  sheetList: { gap: spacing.xs, paddingBottom: spacing.xs },
  sheetRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radii.lg, borderWidth: 1 },
  sheetActions: { flexDirection: 'row', gap: spacing.xs },
});
