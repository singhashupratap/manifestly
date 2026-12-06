import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { Crown, ImagePlus, PenLine } from 'lucide-react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { AppText, PressableScale } from '@/components/ui';
import { radii, spacing } from '@/constants/theme';
import { VISION_CATEGORIES } from '@/data/goals';
import { useAppTheme } from '@/hooks/useAppTheme';
import { mediaUri } from '@/services/mediaFiles';
import type { VisionItem } from '@/types';
import { VisionText } from './VisionText';

const GAP = spacing.sm;
const ADD_TILE_RATIO = 1.1;

type Cell = { kind: 'add' } | { kind: 'item'; item: VisionItem };

const ratioOf = (item: VisionItem) => {
  if (!item.width || !item.height) return 1;
  return Math.min(1.6, Math.max(0.7, item.height / item.width));
};

/** Two-column masonry: each cell goes into the currently shorter column. */
export function VisionGrid({
  items,
  onAdd,
  onOpen,
  showAdd,
  locked = false,
  horizontalPadding,
}: {
  items: VisionItem[];
  onAdd: () => void;
  onOpen: (item: VisionItem) => void;
  showAdd: boolean;
  /** Free board is full: the add tile becomes an upgrade tile. */
  locked?: boolean;
  horizontalPadding: number;
}) {
  const { colors } = useAppTheme();
  const { width } = useWindowDimensions();
  const colWidth = (width - horizontalPadding * 2 - GAP) / 2;

  const cells: Cell[] = [...(showAdd ? [{ kind: 'add' } as Cell] : []), ...items.map((item) => ({ kind: 'item', item }) as Cell)];
  const columns: Cell[][] = [[], []];
  const heights = [0, 0];
  for (const cell of cells) {
    const h = cell.kind === 'add' ? ADD_TILE_RATIO : ratioOf(cell.item);
    const col = heights[0] <= heights[1] ? 0 : 1;
    columns[col].push(cell);
    heights[col] += h;
  }

  return (
    <View style={styles.row}>
      {columns.map((col, ci) => (
        <View key={ci} style={[styles.col, { width: colWidth }]}>
          {col.map((cell) =>
            cell.kind === 'add' ? (
              <PressableScale
                key="add"
                onPress={onAdd}
                accessibilityRole="button"
                accessibilityLabel={locked ? 'Unlock unlimited photos with Pro' : 'Add photos to your vision board'}
                style={[
                  styles.add,
                  { height: colWidth * ADD_TILE_RATIO, borderColor: locked ? colors.gold : colors.primary, backgroundColor: locked ? colors.goldSoft : colors.surface },
                ]}
              >
                {locked ? <Crown size={28} color={colors.gold} /> : <ImagePlus size={28} color={colors.primary} />}
                <AppText variant="label" color={locked ? colors.gold : colors.primary} align="center">
                  {locked ? 'Unlimited photos\nwith Pro' : 'Add photos'}
                </AppText>
              </PressableScale>
            ) : (
              <Animated.View key={cell.item.id} entering={FadeIn.duration(350)}>
                <PressableScale
                  onPress={() => onOpen(cell.item)}
                  accessibilityRole="imagebutton"
                  accessibilityLabel={cell.item.caption || `${VISION_CATEGORIES.find((c) => c.id === cell.item.category)?.title} vision. Tap to write on it`}
                  style={[styles.tile, { height: colWidth * ratioOf(cell.item), backgroundColor: colors.backgroundAlt }]}
                >
                  <Image source={{ uri: mediaUri(cell.item.uri) }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
                  {cell.item.caption ? (
                    <VisionText text={cell.item.caption} style={cell.item.textStyle} size={Math.round(colWidth / 9)} numberOfLines={5} padding={spacing.sm} />
                  ) : (
                    <>
                      <VisionText text="" size={0} padding={0} />
                      <View style={styles.hint}>
                        <PenLine size={13} color="#FFFFFF" />
                        <AppText variant="caption" color="#FFFFFF">
                          Write on it
                        </AppText>
                      </View>
                    </>
                  )}
                </PressableScale>
              </Animated.View>
            ),
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: GAP, alignItems: 'flex-start' },
  col: { gap: GAP },
  add: {
    borderRadius: radii.xl,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  tile: { borderRadius: radii.xl, overflow: 'hidden' },
  hint: {
    position: 'absolute',
    left: spacing.sm,
    bottom: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.xs,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
});
