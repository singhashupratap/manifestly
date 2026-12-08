import { Linking, Platform, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Crown, Sparkles } from 'lucide-react-native';
import { AppText, Button } from '@/components/ui';
import { radii, spacing } from '@/constants/theme';
import { FREE_LIMITS } from '@/features/gating';
import { TRIAL_LENGTH_DAYS } from '@/constants/products';
import { useAffirmationStore } from '@/store/useAffirmationStore';
import { useAudioLibraryStore } from '@/store/useAudioLibraryStore';
import { useUserStore } from '@/store/useUserStore';
import { useVisionStore } from '@/store/useVisionStore';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useEntitlement } from '@/hooks/useEntitlement';
import { openPaywall } from '@/hooks/useGate';
import { usePurchaseFlow } from '@/hooks/usePurchaseFlow';

const MANAGE_URL = Platform.select({
  ios: 'https://apps.apple.com/account/subscriptions',
  android: 'https://play.google.com/store/account/subscriptions',
  default: 'https://apps.apple.com/account/subscriptions',
});

const fmt = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });

/** Plan badge with status line and the right call to action for each tier. */
export function PlanCard() {
  const { colors } = useAppTheme();
  const { tier, isFree, expiresAt, willRenew, isDemoOverride } = useEntitlement();
  const { restore, restoring, trialAvailable } = usePurchaseFlow();

  const badge = tier === 'pro' ? 'Pro' : tier === 'trial' ? 'Free Trial' : 'Free';
  const status = isDemoOverride
    ? 'Demo override active (Developer settings)'
    : tier === 'trial' && expiresAt
      ? `Trial ends ${fmt(expiresAt)}${willRenew ? ' · then your plan starts' : ' · will not renew'}`
      : tier === 'pro' && expiresAt
        ? `${willRenew ? 'Renews' : 'Expires'} ${fmt(expiresAt)}`
        : tier === 'pro'
          ? 'All features unlocked'
          : 'Pro removes every limit and adds your Wishes board, Mind Movie and all meditations.';

  const gradient: readonly [string, string, ...string[]] = isFree ? [colors.primarySoft, colors.surface] : ['#F6D98B', '#E7A9C4', '#B9A2F0'];

  return (
    <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.card, { borderColor: colors.border }]}>
      <View style={styles.top}>
        <View style={[styles.badge, { backgroundColor: isFree ? colors.surface : 'rgba(255,255,255,0.7)' }]}>
          {isFree ? <Sparkles size={14} color={colors.primary} /> : <Crown size={14} color="#8A6A1F" />}
          <AppText variant="label" color={isFree ? colors.primary : '#5A4310'}>
            {badge}
          </AppText>
        </View>
      </View>
      <AppText variant="body" color={isFree ? colors.text : '#2A1F2E'}>
        {status}
      </AppText>
      {isFree ? <FreeUsage /> : null}
      {isFree ? (
        <>
          <Button
            title={trialAvailable ? `Try Pro free for ${TRIAL_LENGTH_DAYS} days` : 'Upgrade to Pro'}
            variant="gold"
            size="md"
            onPress={() => openPaywall('profile')}
          />
          <View style={[styles.actions, styles.center]}>
            <Button
              title="Compare plans"
              variant="ghost"
              size="md"
              onPress={() => router.push({ pathname: '/paywall', params: { reason: 'profile' } })}
            />
            <Button title="Restore" variant="ghost" size="md" onPress={() => void restore()} loading={restoring} />
          </View>
        </>
      ) : (
        <View style={styles.actions}>
          <Button title="Manage subscription" variant="secondary" size="md" onPress={() => Linking.openURL(MANAGE_URL)} style={styles.flex} />
          <Button title="Restore" variant="ghost" size="md" onPress={() => void restore()} loading={restoring} />
        </View>
      )}
    </LinearGradient>
  );
}

/** How much of each free limit is used: a full bar is the clearest reason to upgrade. */
function FreeUsage() {
  const { colors } = useAppTheme();
  const custom = useAffirmationStore((s) => s.custom.length);
  const recordings = useAudioLibraryStore((s) => s.recordings.length);
  const photos = useVisionStore((s) => Math.max(0, ...s.boards.map((b) => b.items.length)));
  const reminders = useUserStore((s) => s.reminders.filter((r) => r.enabled).length);
  const rows = [
    { label: 'Your own affirmations', used: custom, max: FREE_LIMITS.maxCustomAffirmations },
    { label: 'Voice recordings', used: recordings, max: FREE_LIMITS.maxRecordings },
    { label: 'Vision board photos', used: photos, max: FREE_LIMITS.maxPhotosPerBoard },
    { label: 'Daily reminders', used: reminders, max: FREE_LIMITS.maxReminders },
  ];
  return (
    <View style={styles.usage} accessibilityRole="summary">
      <AppText variant="overline" tone="subtle">
        Your free plan
      </AppText>
      {rows.map((r) => {
        const used = Math.min(r.used, r.max);
        const full = r.used >= r.max;
        return (
          <View key={r.label} style={styles.usageRow} accessible accessibilityLabel={`${r.label}: ${used} of ${r.max} used`}>
            <View style={styles.usageText}>
              <AppText variant="caption">{r.label}</AppText>
              <AppText variant="caption" color={full ? colors.gold : colors.textMuted} style={full ? styles.bold : undefined}>
                {full ? 'Full · Pro is unlimited' : `${used} of ${r.max}`}
              </AppText>
            </View>
            <View style={[styles.track, { backgroundColor: colors.border }]}>
              <View style={[styles.fill, { width: `${(used / r.max) * 100}%`, backgroundColor: full ? colors.gold : colors.primary }]} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  usage: { gap: spacing.sm },
  usageRow: { gap: 4 },
  usageText: { flexDirection: 'row', justifyContent: 'space-between' },
  track: { height: 5, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 5, borderRadius: 3 },
  bold: { fontFamily: 'Inter_600SemiBold' },
  card: { borderRadius: radii.xl, padding: spacing.lg, gap: spacing.md, borderWidth: 1 },
  top: { flexDirection: 'row' },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: 999 },
  actions: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  flex: { flex: 1 },
  center: { justifyContent: 'center' },
});
