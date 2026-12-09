import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewInstance, type TextInputInstance } from 'react-native';
import { Check, Crown, Lock, Pencil, Trash2 } from 'lucide-react-native';
import { AppText, BottomSheet, Button, IconButton, TextField } from '@/components/ui';
import { radii, spacing } from '@/constants/theme';
import { FREE_LIMITS, canAddCustomAffirmation, hasPro, visibleCustomAffirmations } from '@/features/gating';
import { useAppTheme } from '@/hooks/useAppTheme';
import { openPaywall } from '@/hooks/useGate';
import { haptic } from '@/services/haptics';
import { CUSTOM_AFFIRMATION_MAX_LENGTH, useAffirmationStore, type CustomAffirmation } from '@/store/useAffirmationStore';
import type { PlanTier } from '@/types';

const IDEAS = ['I am calm, focused and unstoppable.', 'Money comes to me in expected and unexpected ways.', 'I am healthy, happy and grateful.'];

export interface CustomAffirmationSheetProps {
  visible: boolean;
  onClose: () => void;
  tier: PlanTier;
  /** Called after a new affirmation is saved (e.g. to show it in the feed). */
  onAdded?: (item: CustomAffirmation) => void;
}

/** Write, edit and delete your own affirmations. Free: 1, Pro: unlimited. */
export function CustomAffirmationSheet({ visible, onClose, tier, onAdded }: CustomAffirmationSheetProps) {
  const { colors } = useAppTheme();
  const custom = useAffirmationStore((s) => s.custom);
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const pro = hasPro(tier);
  const visibleCount = visibleCustomAffirmations(tier);
  const canAdd = canAddCustomAffirmation(tier, custom.length).allowed;

  useEffect(() => {
    if (!visible) {
      setText('');
      setEditing(null);
    }
  }, [visible]);

  const save = () => {
    const store = useAffirmationStore.getState();
    if (editing) {
      store.updateCustom(editing, text);
      haptic.success();
      setEditing(null);
      setText('');
      return;
    }
    const result = store.addCustom(text);
    if (!result.allowed) {
      haptic.warning();
      onClose();
      openPaywall(result.reason);
      return;
    }
    if (result.item) {
      haptic.success();
      setText('');
      onAdded?.(result.item);
    }
  };

  const remove = (id: string) => {
    useAffirmationStore.getState().removeCustom(id);
    haptic.light();
    if (editing === id) {
      setEditing(null);
      setText('');
    }
  };

  const showComposer = canAdd || editing !== null;
  const scrollRef = useRef<ScrollViewInstance>(null);
  const inputRef = useRef<TextInputInstance>(null);
  // Keep the text box in view above the keyboard while typing.
  const revealComposer = () => setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 250);

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="My Affirmations"
      subtitle={pro ? 'Write as many as you like. They appear first in your feed.' : `Free plan: ${FREE_LIMITS.maxCustomAffirmations} personal affirmation. Pro: unlimited.`}
    >
      <ScrollView ref={scrollRef} style={styles.scroll} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {custom.map((c, i) => {
          const locked = i >= visibleCount;
          return (
            <View key={c.id} style={[styles.item, { backgroundColor: colors.surface, borderColor: editing === c.id ? colors.primary : colors.border }]}>
              {locked ? <Lock size={16} color={colors.gold} /> : null}
              <AppText variant="body" style={[styles.flex, locked && { opacity: 0.5 }]}>
                {c.text}
              </AppText>
              {locked ? (
                <IconButton icon={<Crown size={18} color={colors.gold} />} variant="plain" size={36} onPress={() => openPaywall('customAffirmationLimit')} accessibilityLabel="Unlock with Pro" />
              ) : (
                <IconButton
                  icon={<Pencil size={18} color={colors.textMuted} />}
                  variant="plain"
                  size={36}
                  onPress={() => {
                    setEditing(c.id);
                    setText(c.text);
                    setTimeout(() => inputRef.current?.focus(), 50);
                  }}
                  accessibilityLabel="Edit affirmation"
                />
              )}
              <IconButton icon={<Trash2 size={18} color={colors.textMuted} />} variant="plain" size={36} onPress={() => remove(c.id)} accessibilityLabel="Delete affirmation" />
            </View>
          );
        })}

        {showComposer ? (
          <>
            <TextField
              ref={inputRef}
              onFocus={revealComposer}
              value={text}
              onChangeText={setText}
              placeholder="I am…"
              multiline
              maxLength={CUSTOM_AFFIRMATION_MAX_LENGTH}
              accessibilityLabel="Your affirmation"
              autoFocus={custom.length === 0}
            />
            <AppText variant="caption" tone="subtle" align="right">
              {text.length}/{CUSTOM_AFFIRMATION_MAX_LENGTH} · Tip: write in the present tense, as if it's already true.
            </AppText>
            {custom.length === 0 && !text ? (
              <View style={styles.ideas}>
                {IDEAS.map((idea) => (
                  <Button key={idea} title={idea} variant="secondary" size="md" onPress={() => setText(idea)} />
                ))}
              </View>
            ) : null}
            <Button
              title={editing ? 'Save changes' : 'Add to my feed'}
              icon={<Check size={18} color="#FFFFFF" />}
              onPress={save}
              disabled={!text.trim()}
            />
          </>
        ) : (
          <View style={[styles.upsell, { backgroundColor: colors.primarySoft }]}>
            <Crown size={22} color={colors.gold} />
            <AppText variant="bodyMedium" align="center">
              Want more? Pro lets you write unlimited affirmations for every goal.
            </AppText>
            <Button
              title="Unlock unlimited"
              variant="gold"
              onPress={() => {
                onClose();
                openPaywall('customAffirmationLimit');
              }}
            />
          </View>
        )}
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  body: { gap: spacing.sm, paddingBottom: spacing.xs },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingLeft: spacing.md, paddingVertical: spacing.xs, borderRadius: radii.lg, borderWidth: 1 },
  flex: { flex: 1 },
  ideas: { gap: spacing.xs },
  upsell: { alignItems: 'center', gap: spacing.sm, padding: spacing.lg, borderRadius: radii.xl },
});
