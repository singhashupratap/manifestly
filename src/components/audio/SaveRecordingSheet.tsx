import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BottomSheet, Button, TextField } from '@/components/ui';
import { spacing } from '@/constants/theme';

export interface SaveRecordingSheetProps {
  visible: boolean;
  mode: 'save' | 'rename';
  initialTitle: string;
  onSave: (title: string) => void;
  onDiscard: () => void;
  busy?: boolean;
}

/** Names a new recording (or renames an existing one). */
export function SaveRecordingSheet({ visible, mode, initialTitle, onSave, onDiscard, busy = false }: SaveRecordingSheetProps) {
  const [title, setTitle] = useState(initialTitle);
  useEffect(() => {
    if (visible) setTitle(initialTitle);
  }, [visible, initialTitle]);
  const trimmed = title.trim();
  return (
    <BottomSheet
      visible={visible}
      onClose={onDiscard}
      title={mode === 'save' ? 'Save your recording' : 'Rename recording'}
      subtitle={mode === 'save' ? 'Give it a name you will love hearing.' : undefined}
    >
      <TextField
        value={title}
        onChangeText={setTitle}
        placeholder="e.g. Morning abundance"
        autoFocus
        maxLength={48}
        returnKeyType="done"
        onSubmitEditing={() => trimmed && onSave(trimmed)}
        accessibilityLabel="Recording name"
      />
      <View style={styles.actions}>
        <Button title={mode === 'save' ? 'Save Recording' : 'Save'} onPress={() => onSave(trimmed)} disabled={!trimmed} loading={busy} />
        <Button title={mode === 'save' ? 'Discard' : 'Cancel'} variant="ghost" size="md" onPress={onDiscard} disabled={busy} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({ actions: { gap: spacing.xs } });
