import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Check } from 'lucide-react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { ThemeBackground } from '@/components/backgrounds/ThemeBackground';
import { OnboardingShell } from '@/components/onboarding/OnboardingShell';
import { AppText, Button, PressableScale } from '@/components/ui';
import { ONBOARDING_THEME_IDS, getTheme } from '@/constants/backgrounds';
import { radii, shadow, spacing, typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';
import { personalize } from '@/lib/text';
import { useUserStore } from '@/store/useUserStore';

/** Onboarding step 4 — pick a starting background theme, with live preview. */
export default function ThemeStep() {
  const { colors } = useAppTheme();
  const firstName = useUserStore((s) => s.profile.firstName);
  const savedId = useUserStore((s) => s.preferences.themeId);
  const setTheme = useUserStore((s) => s.setTheme);
  const [themeId, setThemeId] = useState<string>(
    (ONBOARDING_THEME_IDS as readonly string[]).includes(savedId) ? savedId : ONBOARDING_THEME_IDS[0],
  );
  const theme = getTheme(themeId);

  return (
    <OnboardingShell
      step={5}
      title="Choose your sanctuary"
      subtitle="Your affirmations will appear on this background. Unlock dozens more anytime."
      footer={
        <Button
          title="Continue"
          onPress={() => {
            setTheme(themeId);
            router.push({ pathname: '/sign-in', params: { mode: 'signup' } });
          }}
        />
      }
    >
      <Animated.View key={themeId} entering={FadeIn.duration(350)} style={[styles.preview, shadow(3)]}>
        <ThemeBackground theme={theme} />
        <View style={styles.previewContent}>
          <AppText variant="overline" color={theme.mutedTextColor}>
            Today's affirmation
          </AppText>
          <AppText style={[typography.affirmationSerif, styles.quote]} color={theme.textColor} align="center">
            {personalize('I am worthy of good things, {name}, starting now.', firstName)}
          </AppText>
        </View>
      </Animated.View>

      <View style={styles.swatches} accessibilityRole="radiogroup">
        {ONBOARDING_THEME_IDS.map((id) => {
          const t = getTheme(id);
          const selected = id === themeId;
          return (
            <PressableScale
              key={id}
              onPress={() => setThemeId(id)}
              hapticStyle="selection"
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={t.name}
              style={styles.swatchWrap}
            >
              <View style={[styles.swatch, { borderColor: selected ? colors.primary : 'transparent' }]}>
                <View style={styles.swatchInner}>
                  <ThemeBackground theme={t} animated={false} />
                  {selected ? (
                    <View style={[styles.check, { backgroundColor: colors.primary }]}>
                      <Check size={14} color="#FFFFFF" strokeWidth={3} />
                    </View>
                  ) : null}
                </View>
              </View>
              <AppText variant="caption" tone={selected ? 'primary' : 'muted'} align="center">
                {t.name}
              </AppText>
            </PressableScale>
          );
        })}
      </View>
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  preview: { height: 300, borderRadius: radii.xxl, overflow: 'hidden' },
  previewContent: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.md },
  quote: { fontSize: 26, lineHeight: 36 },
  swatches: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.xl },
  swatchWrap: { flex: 1, gap: spacing.xs },
  swatch: { borderRadius: radii.lg + 3, borderWidth: 2.5, padding: 3 },
  swatchInner: { height: 92, borderRadius: radii.lg, overflow: 'hidden', alignItems: 'flex-end', padding: 6 },
  check: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
});
