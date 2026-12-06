import type { ReactNode } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { HIT_SLOP } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';
import { PressableScale } from './PressableScale';

export interface IconButtonProps {
  icon: ReactNode;
  onPress: () => void;
  accessibilityLabel: string;
  size?: number;
  variant?: 'surface' | 'glass' | 'plain';
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
}

export function IconButton({ icon, onPress, accessibilityLabel, size = 44, variant = 'surface', style, disabled }: IconButtonProps) {
  const { colors } = useAppTheme();
  const bg = variant === 'surface' ? colors.surface : variant === 'glass' ? 'rgba(255,255,255,0.22)' : 'transparent';
  return (
    <PressableScale
      onPress={onPress}
      hitSlop={HIT_SLOP}
      hapticStyle="selection"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      pressedScale={0.9}
      style={[
        styles.base,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: bg },
        variant === 'surface' && { borderWidth: 1, borderColor: colors.border },
        style,
      ]}
    >
      {icon}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center' },
});
