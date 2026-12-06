import { Text, type TextProps } from 'react-native';
import { typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';

export type TextVariant = keyof typeof typography;
type Tone = 'default' | 'muted' | 'subtle' | 'primary' | 'gold' | 'danger' | 'onPrimary';

export interface AppTextProps extends TextProps {
  variant?: TextVariant;
  tone?: Tone;
  /** Overrides tone with an explicit colour (e.g. text on a background theme). */
  color?: string;
  align?: 'left' | 'center' | 'right';
}

export function AppText({ variant = 'body', tone = 'default', color, align, style, ...rest }: AppTextProps) {
  const { colors } = useAppTheme();
  const toneColor: Record<Tone, string> = {
    default: colors.text,
    muted: colors.textMuted,
    subtle: colors.textSubtle,
    primary: colors.primary,
    gold: colors.gold,
    danger: colors.danger,
    onPrimary: colors.onPrimary,
  };
  return (
    <Text
      maxFontSizeMultiplier={1.4}
      style={[typography[variant], { color: color ?? toneColor[tone] }, align ? { textAlign: align } : null, style]}
      {...rest}
    />
  );
}
