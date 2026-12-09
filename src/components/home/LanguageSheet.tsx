import { ScrollView, StyleSheet, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { isTranslationAvailable } from 'ml-translate';
import { AppText, BottomSheet, PressableScale, SegmentedControl } from '@/components/ui';
import { radii, spacing } from '@/constants/theme';
import { AFFIRMATION_LANGUAGES, languageMeta, type AffirmationLanguage, type GrammarForm } from '@/data/i18n';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useUserStore } from '@/store/useUserStore';

const FORMS: { value: GrammarForm; label: string }[] = [
  { value: 'm', label: 'Masculine' },
  { value: 'f', label: 'Feminine' },
];

/** Choose the language of Home affirmations (and the wording for gendered languages). */
export function LanguageSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { colors } = useAppTheme();
  const language = useUserStore((s) => s.preferences.affirmationLanguage);
  const form = useUserStore((s) => s.preferences.grammarForm);

  // Close right after a choice (a short beat so the tick is seen). "Speak to me as" for gendered
  // languages stays available the next time the sheet is opened.
  const closeSoon = () => setTimeout(onClose, 220);
  const choose = (id: AffirmationLanguage) => {
    useUserStore.getState().setAffirmationLanguage(id);
    closeSoon();
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Affirmation language"
      subtitle={
        isTranslationAvailable
          ? 'Your own affirmations are translated on your phone too (first time needs internet).'
          : 'Your own affirmations show as you wrote them.'
      }
    >
      <ScrollView style={styles.scroll} contentContainerStyle={styles.list}>
        {AFFIRMATION_LANGUAGES.map((l) => {
          const selected = l.id === language;
          return (
            <PressableScale
              key={l.id}
              onPress={() => choose(l.id)}
              hapticStyle="selection"
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={l.label}
              style={[styles.row, { backgroundColor: selected ? colors.primarySoft : colors.surface, borderColor: selected ? colors.primary : colors.border }]}
            >
              <View style={styles.flex}>
                <AppText variant="bodyMedium">{l.native}</AppText>
                {l.native !== l.label ? (
                  <AppText variant="caption" tone="muted">
                    {l.label}
                  </AppText>
                ) : null}
              </View>
              {selected ? <Check size={18} color={colors.primary} /> : null}
            </PressableScale>
          );
        })}
        {languageMeta(language).gendered ? (
          <View style={styles.form}>
            <AppText variant="label" tone="muted">
              Speak to me as
            </AppText>
            <SegmentedControl options={FORMS} value={form} onChange={(v) => {
                useUserStore.getState().setGrammarForm(v);
                closeSoon();
              }} />
          </View>
        ) : null}
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  list: { gap: spacing.xs, paddingBottom: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radii.lg, borderWidth: 1 },
  flex: { flex: 1 },
  form: { gap: spacing.xs, marginTop: spacing.sm },
});
