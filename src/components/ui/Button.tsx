import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { radii, shadow, spacing } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';
import { AppText } from './AppText';
import { PressableScale } from './PressableScale';

type Variant = 'primary' | 'secondary' | 'ghost' | 'gold' | 'outline';

export interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: Variant;
  size?: 'md' | 'lg';
  icon?: ReactNode;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
  testID?: string;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'lg',
  icon,
  loading = false,
  disabled = false,
  style,
  accessibilityHint,
  testID,
}: ButtonProps) {
  const { colors } = useAppTheme();
  const height = size === 'lg' ? 56 : 46;

  const textColor: Record<Variant, string> = {
    primary: '#FFFFFF',
    gold: '#2A1F08',
    secondary: colors.text,
    ghost: colors.primary,
    outline: colors.text,
  };

  const content = (
    <View style={styles.content}>
      {loading ? (
        <ActivityIndicator color={textColor[variant]} />
      ) : (
        <>
          {icon}
          <AppText variant="label" color={textColor[variant]} style={size === 'lg' ? styles.lgText : null}>
            {title}
          </AppText>
        </>
      )}
    </View>
  );

  const base = [styles.base, { height, borderRadius: radii.pill }];

  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled || loading}
      hapticStyle={variant === 'ghost' ? 'selection' : 'light'}
      accessibilityLabel={title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      testID={testID}
      style={[variant === 'primary' || variant === 'gold' ? shadow(2, variant === 'gold' ? '#8A6A1F' : colors.primary) : null, style]}
    >
      {variant === 'primary' || variant === 'gold' ? (
        <LinearGradient
          colors={variant === 'gold' ? ['#F3DA97', '#D9B45A', '#C29A3F'] : ['#9A8CFF', '#7C6CF2', '#6A57E8']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={base}
        >
          {content}
        </LinearGradient>
      ) : (
        <View
          style={[
            base,
            variant === 'secondary' && { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
            variant === 'outline' && { borderWidth: 1.5, borderColor: colors.text },
          ]}
        >
          {content}
        </View>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl },
  content: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  lgText: { fontSize: 16 },
});
