import { Linking, Platform, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Crown, Sparkles } from 'lucide-react-native';
import { AppText, Button } from '@/components/ui';
import { radii, spacing } from '@/constants/theme';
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
  const { restore, restoring } = usePurchaseFlow();

  const badge = tier === 'pro' ? 'Pro' : tier === 'trial' ? 'Free Trial' : 'Free';
  const status = isDemoOverride
    ? 'Demo override active (Developer settings)'
    : tier === 'trial' && expiresAt
      ? `Trial ends ${fmt(expiresAt)}${willRenew ? ' · then your plan starts' : ' · will not renew'}`
      : tier === 'pro' && expiresAt
        ? `${willRenew ? 'Renews' : 'Expires'} ${fmt(expiresAt)}`
        : tier === 'pro'
          ? 'All features unlocked'
          : 'Unlock every theme, meditation and unlimited vision boards.';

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
      <View style={styles.actions}>
        {isFree ? (
          <Button title="Upgrade to Pro" variant="gold" size="md" onPress={() => openPaywall('profile')} style={styles.flex} />
        ) : (
          <Button title="Manage subscription" variant="secondary" size="md" onPress={() => Linking.openURL(MANAGE_URL)} style={styles.flex} />
        )}
        <Button title="Restore" variant="ghost" size="md" onPress={() => void restore()} loading={restoring} />
      </View>
      {isFree ? (
        <Button title="Compare plans" variant="ghost" size="md" onPress={() => router.push({ pathname: '/paywall', params: { reason: 'profile' } })} />
      ) : null}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radii.xl, padding: spacing.lg, gap: spacing.md, borderWidth: 1 },
  top: { flexDirection: 'row' },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: 999 },
  actions: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  flex: { flex: 1 },
});
