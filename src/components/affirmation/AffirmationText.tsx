import { typography, type AffirmationFont } from '@/constants/theme';
import { AppText } from '@/components/ui';

/** Affirmation quote typography that scales down gracefully for longer lines. */
export function AffirmationText({
  text,
  font,
  color,
  scale = 1,
}: {
  text: string;
  font: AffirmationFont;
  color: string;
  scale?: number;
}) {
  const base = font === 'serif' ? typography.affirmationSerif : typography.affirmationSans;
  const lengthFactor = text.length > 70 ? 0.84 : text.length > 45 ? 0.92 : 1;
  const size = base.fontSize * lengthFactor * scale;
  return (
    <AppText
      align="center"
      color={color}
      style={[base, { fontSize: size, lineHeight: size * 1.38 }]}
      accessibilityRole="text"
    >
      {text}
    </AppText>
  );
}
