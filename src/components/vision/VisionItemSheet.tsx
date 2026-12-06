import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Trash2 } from 'lucide-react-native';
import { BottomSheet, Button, Chip, TextField } from '@/components/ui';
import { radii, spacing } from '@/constants/theme';
import { VISION_CATEGORIES } from '@/data/goals';
import { useAppTheme } from '@/hooks/useAppTheme';
import { mediaUri } from '@/services/mediaFiles';
import type { VisionCategory, VisionItem } from '@/types';

/** Edit a vision photo's caption and category, or remove it. */
export function VisionItemSheet({
  item,
  onClose,
  onSave,
  onDelete,
}: {
  item: VisionItem | null;
  onClose: () => void;
  onSave: (patch: { caption: string; category: VisionCategory }) => void;
  onDelete: () => void;
}) {
  const { colors } = useAppTheme();
  const [caption, setCaption] = useState('');
  const [category, setCategory] = useState<VisionCategory>('career');

  useEffect(() => {
    if (item) {
      setCaption(item.caption);
      setCategory(item.category);
    }
  }, [item]);

  return (
    <BottomSheet visible={item !== null} onClose={onClose} title="Your vision">
      {item ? (
        <View style={styles.body}>
          <Image source={{ uri: mediaUri(item.uri) }} style={styles.preview} contentFit="cover" />
          <TextField
            label="Caption"
            value={caption}
            onChangeText={setCaption}
            placeholder="I live by the ocean and wake up inspired."
            maxLength={120}
            returnKeyType="done"
          />
          <View style={styles.chips}>
            {VISION_CATEGORIES.map((c) => (
              <Chip key={c.id} label={c.title} emoji={c.emoji} selected={category === c.id} onPress={() => setCategory(c.id)} />
            ))}
          </View>
          <Button title="Save" onPress={() => onSave({ caption: caption.trim(), category })} />
          <Button title="Remove photo" variant="ghost" icon={<Trash2 size={18} color={colors.danger} />} onPress={onDelete} />
        </View>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.md },
  preview: { width: '100%', height: 180, borderRadius: radii.lg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
});
