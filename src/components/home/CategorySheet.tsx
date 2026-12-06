import { ScrollView, StyleSheet, View } from 'react-native';
import { Check, Crown, Heart, PenLine, Shuffle } from 'lucide-react-native';
import { AppText, BottomSheet, PressableScale } from '@/components/ui';
import { radii, spacing } from '@/constants/theme';
import { AFFIRMATION_CATEGORIES } from '@/data/affirmations';
import { canUseCategory } from '@/features/gating';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { AffirmationCategoryId, PlanTier } from '@/types';

export type FeedChoice = { kind: 'mix' } | { kind: 'favorites' } | { kind: 'custom' } | { kind: 'category'; id: AffirmationCategoryId };

export interface CategorySheetProps {
  visible: boolean;
  onClose: () => void;
  tier: PlanTier;
  current: FeedChoice;
  favoritesCount: number;
  customCount: number;
  onChoose: (choice: FeedChoice) => void;
}

export function CategorySheet({ visible, onClose, tier, current, favoritesCount, customCount, onChoose }: CategorySheetProps) {
  const { colors } = useAppTheme();
  const isCurrent = (c: FeedChoice) =>
    c.kind === current.kind && (c.kind !== 'category' || (current.kind === 'category' && current.id === c.id));

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Affirmation categories">
      <ScrollView style={styles.scroll} contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
        <Row
          isCurrent={isCurrent}
          onChoose={onChoose}
          choice={{ kind: 'mix' }}
          title="My Mix"
          subtitle="Based on your goals"
          left={<Shuffle size={20} color={colors.primary} />}
          locked={false}
        />
        <Row
          isCurrent={isCurrent}
          onChoose={onChoose}
          choice={{ kind: 'favorites' }}
          title="Favourites"
          subtitle={favoritesCount > 0 ? `${favoritesCount} saved` : 'Tap ♥ on any affirmation'}
          left={<Heart size={20} color="#F2557A" />}
          locked={false}
        />
        <Row
          isCurrent={isCurrent}
          onChoose={onChoose}
          choice={{ kind: 'custom' }}
          title="My Affirmations"
          subtitle={customCount > 0 ? `${customCount} written by you` : 'Write your own'}
          left={<PenLine size={20} color={colors.primary} />}
          locked={false}
        />
        {AFFIRMATION_CATEGORIES.map((c) => (
          <Row
            key={c.id}
            isCurrent={isCurrent}
            onChoose={onChoose}
            choice={{ kind: 'category', id: c.id }}
            title={c.title}
            subtitle={c.description}
            left={<AppText style={styles.emoji}>{c.emoji}</AppText>}
            locked={!canUseCategory(tier, c.id).allowed}
          />
        ))}
      </ScrollView>
    </BottomSheet>
  );
}

interface RowProps {
  choice: FeedChoice;
  title: string;
  subtitle: string;
  left: React.ReactNode;
  locked: boolean;
  isCurrent: (c: FeedChoice) => boolean;
  onChoose: (c: FeedChoice) => void;
}

function Row({ choice, title, subtitle, left, locked, isCurrent, onChoose }: RowProps) {
  const { colors } = useAppTheme();
  const selected = isCurrent(choice);
  return (
    <PressableScale
      onPress={() => onChoose(choice)}
      hapticStyle="selection"
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`${title}${locked ? ', Pro' : ''}`}
      style={[styles.row, { backgroundColor: selected ? colors.primarySoft : colors.surface, borderColor: selected ? colors.primary : colors.border }]}
    >
      <View style={styles.left}>{left}</View>
      <View style={styles.flex}>
        <AppText variant="bodyMedium">{title}</AppText>
        <AppText variant="caption" tone="muted">
          {subtitle}
        </AppText>
      </View>
      {locked ? <Crown size={18} color={colors.gold} /> : selected ? <Check size={18} color={colors.primary} /> : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  list: { gap: spacing.xs, paddingBottom: spacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radii.lg,
    borderWidth: 1,
  },
  left: { width: 28, alignItems: 'center' },
  emoji: { fontSize: 20 },
  flex: { flex: 1 },
});
