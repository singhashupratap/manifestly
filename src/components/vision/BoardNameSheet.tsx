import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BottomSheet, Button, TextField } from '@/components/ui';
import { spacing } from '@/constants/theme';

/** Name a new board or rename an existing one. */
export function BoardNameSheet({
  visible,
  mode,
  initialTitle,
  onSubmit,
  onClose,
}: {
  visible: boolean;
  mode: 'create' | 'rename';
  initialTitle: string;
  onSubmit: (title: string) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(initialTitle);
  useEffect(() => {
    if (visible) setTitle(initialTitle);
  }, [visible, initialTitle]);

  return (
    <BottomSheet visible={visible} onClose={onClose} title={mode === 'create' ? 'New vision board' : 'Rename board'}>
      <View style={styles.body}>
        <TextField
          value={title}
          onChangeText={setTitle}
          placeholder="Dream home, 2027 goals…"
          maxLength={40}
          autoFocus
          returnKeyType="done"
          onSubmitEditing={() => title.trim() && onSubmit(title)}
        />
        <Button title={mode === 'create' ? 'Create board' : 'Save'} onPress={() => onSubmit(title)} disabled={!title.trim()} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({ body: { gap: spacing.md } });
