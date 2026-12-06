import { useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Clapperboard, Crown, MoreHorizontal, Plus } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useShallow } from 'zustand/react/shallow';
import { JournalCalendar, monthOf } from '@/components/journal/JournalCalendar';
import { JournalEditor } from '@/components/journal/JournalEditor';
import { JournalInsights } from '@/components/journal/JournalInsights';
import { useTabBarSpace } from '@/components/navigation/TabBar';
import { AppText, Button, Chip, IconButton, SegmentedControl } from '@/components/ui';
import { BoardNameSheet } from '@/components/vision/BoardNameSheet';
import { VisionGrid } from '@/components/vision/VisionGrid';
import { VisionItemSheet } from '@/components/vision/VisionItemSheet';
import { spacing } from '@/constants/theme';
import { VISION_CATEGORIES } from '@/data/goals';
import { FREE_LIMITS, canAddBoard, canAddPhoto, canPlayMindMovie, canViewJournalDay, hasPro, remainingPhotoSlots } from '@/features/gating';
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
      <View style={styles.header}>
        <AppText variant="title" accessibilityRole="header">
          {tab === 'board' ? 'See It' : 'Feel It'}
        </AppText>
        <AppText variant="caption" tone="muted">
          {tab === 'board' ? 'Picture the life you are calling in.' : 'A few lines a day keeps your intentions alive.'}
        </AppText>
      </View>
      <View style={styles.segment}>
        <SegmentedControl options={TABS} value={tab} onChange={setTab} />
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
    </View>
  );
}

type TabProps = { tier: ReturnType<typeof useEntitlement>['tier']; guard: ReturnType<typeof useGate> };

function BoardTab({ tier, guard }: TabProps) {
  const { colors } = useAppTheme();
  const boards = useVisionStore((s) => s.boards);
  const board = useVisionStore(selectActiveBoard);
  const allItems = useVisionStore(useShallow(selectAllVisionItems));
  const [filter, setFilter] = useState<VisionCategory | null>(null);
  const [editing, setEditing] = useState<VisionItem | null>(null);
  const [boardSheet, setBoardSheet] = useState<'create' | 'rename' | null>(null);
  const [importing, setImporting] = useState(false);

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
    else if (res.added === 1) setEditing(useVisionStore.getState().boards.find((b) => b.id === board.id)?.items[0] ?? null);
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
    if (!guard(canAddBoard(tier, boards.length))) return;
    setBoardSheet('create');
  };

  const boardMenu = () => {
    Alert.alert(board.title, undefined, [
      { text: 'Rename', onPress: () => setBoardSheet('rename') },
      {
        text: boards.length > 1 ? 'Delete board' : 'Clear board',
        style: 'destructive',
        onPress: () =>
          Alert.alert(boards.length > 1 ? 'Delete this board?' : 'Clear this board?', 'Its photos will be permanently removed.', [
            { text: 'Cancel', style: 'cancel' },
            {
              text: boards.length > 1 ? 'Delete' : 'Clear',
              style: 'destructive',
              onPress: () => useVisionStore.getState().deleteBoard(board.id).forEach((i) => deleteMedia(i.uri)),
            },
          ]),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  return (
    <>
      <Button
        title="Play Mind Movie"
        variant={pro ? 'primary' : 'gold'}
        icon={pro ? <Clapperboard size={20} color={colors.onPrimary} /> : <Crown size={20} color="#3A2A05" />}
        onPress={playMovie}
        accessibilityHint="Plays your vision photos as a slideshow with your affirmations and music"
      />

      <View style={styles.boardRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.flex}>
          {boards.map((b) => (
            <Chip key={b.id} label={b.title} selected={b.id === board.id} onPress={() => useVisionStore.getState().setActiveBoard(b.id)} />
          ))}
          <Chip
            label="New board"
            selected={false}
            onPress={newBoard}
            trailing={canAddBoard(tier, boards.length).allowed ? <Plus size={14} color={colors.textMuted} /> : <Crown size={14} color={colors.gold} />}
          />
        </ScrollView>
        <IconButton icon={<MoreHorizontal size={20} color={colors.text} />} onPress={boardMenu} accessibilityLabel="Board options" />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip label="All" selected={filter === null} onPress={() => setFilter(null)} />
        {VISION_CATEGORIES.map((c) => (
          <Chip key={c.id} label={c.title} emoji={c.emoji} selected={filter === c.id} onPress={() => setFilter(filter === c.id ? null : c.id)} />
        ))}
      </ScrollView>

      {!pro ? (
        <AppText variant="caption" tone="muted">
          {Math.min(board.items.length, FREE_LIMITS.maxPhotosPerBoard)} of {FREE_LIMITS.maxPhotosPerBoard} free photos used
          {atLimit ? ' · Go Pro for unlimited' : ''}
        </AppText>
      ) : null}

      {importing ? (
        <AppText variant="caption" tone="primary">
          Adding your photos…
        </AppText>
      ) : null}

      <VisionGrid items={items} onAdd={addPhotos} onOpen={setEditing} showAdd={!importing} horizontalPadding={H_PAD} />

      {board.items.length === 0 ? (
        <AppText variant="body" tone="muted" align="center">
          Add images of the home, travels, career and love you are manifesting. Look at them daily.
        </AppText>
      ) : null}

      <VisionItemSheet
        item={editing}
        onClose={() => setEditing(null)}
        onSave={(patch) => {
          if (editing) useVisionStore.getState().updateItem(board.id, editing.id, patch);
          haptic.light();
          setEditing(null);
        }}
        onDelete={() => {
          if (!editing) return;
          const removed = useVisionStore.getState().removeItem(board.id, editing.id);
          deleteMedia(removed?.uri);
          setEditing(null);
        }}
      />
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
  boardRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  chips: { gap: spacing.xs, paddingRight: spacing.sm },
});
