import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { AppText } from '@/components/ui';
import { useAppTheme } from '@/hooks/useAppTheme';
import { mediaUri } from '@/services/mediaFiles';

/** The user's profile photo, or their initial on a coloured circle. */
export function Avatar({ photoUri, name, size }: { photoUri?: string | null; name: string; size: number }) {
  const { colors } = useAppTheme();
  const initial = (name.trim()[0] ?? '✦').toUpperCase();
  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.primary }]}>
      {photoUri ? (
        <Image source={{ uri: mediaUri(photoUri) }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} accessibilityIgnoresInvertColors />
      ) : (
        <AppText variant="title" color={colors.onPrimary} style={{ fontSize: size * 0.42, lineHeight: size * 0.55 }}>
          {initial}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
