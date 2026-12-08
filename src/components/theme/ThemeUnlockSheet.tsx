import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { Crown, Palette } from 'lucide-react-native';
import { AppText, BottomSheet, PressableScale } from '@/components/ui';
import { getThemePack } from '@/constants/backgrounds';
import { radii, spacing } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { BackgroundTheme } from '@/types';

export interface ThemeUnlockSheetProps {
  theme: BackgroundTheme | null;
  packPrice: string;
  trialAvailable: boolean;
  busy: boolean;
  onClose: () => void;
  onGoPro: () => void;
  onBuyPack: () => void;
}

/** The two unlock choices for a free user tapping a premium theme. */
export function ThemeUnlockSheet({ theme: current, packPrice, trialAvailable, busy, onClose, onGoPro, onBuyPack }: ThemeUnlockSheetProps) {
  const { colors } = useAppTheme();
  // Keep the last theme so the sheet can glide out after the parent clears it.
  const last = useRef(current);
  if (current?.packId) last.current = current;
  const theme = last.current;
  if (!theme?.packId) return null;
  const pack = getThemePack(theme.packId);
  return (
    <BottomSheet visible={!!current?.packId} onClose={onClose} title={`Unlock ${theme.name}`} subtitle="Choose how you'd like to unlock this theme.">
      <View style={styles.options}>
        <PressableScale
          onPress={onGoPro}
          disabled={busy}
          accessibilityLabel={trialAvailable ? 'Unlock all themes and features with a 7-day free trial' : 'Unlock all themes and features with Pro'}
          style={[styles.option, { borderColor: colors.gold, backgroundColor: colors.goldSoft }]}
        >
          <View style={[styles.icon, { backgroundColor: colors.gold }]}>
            <Crown size={20} color="#2A1F08" />
          </View>
          <View style={styles.flex}>
            <AppText variant="heading">Unlock ALL Themes + All Features</AppText>
            <AppText variant="caption" tone="muted">
              {trialAvailable ? 'Start your 7-day free trial · Best value' : 'Go Pro · Best value'}
            </AppText>
          </View>
        </PressableScale>

        <PressableScale
          onPress={onBuyPack}
          disabled={busy}
          accessibilityLabel={`Buy ${pack.name} only for ${packPrice}`}
          style={[styles.option, { borderColor: colors.border, backgroundColor: colors.surface }]}
        >
          <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
            <Palette size={20} color={colors.primary} />
          </View>
          <View style={styles.flex}>
            <AppText variant="heading">Buy This Theme Pack Only</AppText>
            <AppText variant="caption" tone="muted">
              {busy ? 'Processing…' : `${pack.name} · ${pack.themeIds.length} themes · one-time ${packPrice}`}
            </AppText>
          </View>
        </PressableScale>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  options: { gap: spacing.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.xl,
    borderWidth: 1.5,
  },
  icon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: 2 },
});
