import { StyleSheet, View, type TextStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { AppText } from '@/components/ui';
import { fontFamilies, radii } from '@/constants/theme';
import { scriptSafeStyle } from '@/lib/text';
import type { VisionTextColor, VisionTextFont, VisionTextPosition, VisionTextStyle } from '@/types';

export const DEFAULT_VISION_TEXT_STYLE: VisionTextStyle = { font: 'serif', color: 'white', position: 'bottom' };

export const VISION_FONTS: { id: VisionTextFont; label: string; family: string }[] = [
  { id: 'serif', label: 'Elegant', family: fontFamilies.serifMedium },
  { id: 'italic', label: 'Dreamy', family: fontFamilies.serifItalic },
  { id: 'sans', label: 'Bold', family: fontFamilies.sansBold },
];

export const VISION_COLORS: { id: VisionTextColor; label: string; text: string; swatch: string }[] = [
  { id: 'white', label: 'White', text: '#FFFFFF', swatch: '#FFFFFF' },
  { id: 'gold', label: 'Gold', text: '#F6D77E', swatch: '#F6D77E' },
  { id: 'blush', label: 'Blush', text: '#FFC9D9', swatch: '#FFC9D9' },
  { id: 'label', label: 'Label', text: '#2A1F2E', swatch: '#2A1F2E' },
];

export const VISION_POSITIONS: { value: VisionTextPosition; label: string }[] = [
  { value: 'top', label: 'Top' },
  { value: 'center', label: 'Middle' },
  { value: 'bottom', label: 'Bottom' },
];

const SHADE: Record<VisionTextPosition, { colors: [string, string, ...string[]]; locations: [number, number, ...number[]] }> = {
  top: { colors: ['rgba(0,0,0,0.6)', 'rgba(0,0,0,0)'], locations: [0, 0.6] },
  center: { colors: ['rgba(0,0,0,0)', 'rgba(0,0,0,0.5)', 'rgba(0,0,0,0)'], locations: [0.1, 0.5, 0.9] },
  bottom: { colors: ['rgba(0,0,0,0)', 'rgba(0,0,0,0.65)'], locations: [0.4, 1] },
};

/**
 * The user's words drawn on a vision photo. Fills its parent (place it over the image).
 * `size` is the base font size: small on board tiles, large in the editor and Mind Movie.
 */
export function VisionText({
  text,
  style,
  size,
  numberOfLines,
  padding,
}: {
  text: string;
  style?: VisionTextStyle;
  size: number;
  numberOfLines?: number;
  padding: number;
}) {
  const s = style ?? DEFAULT_VISION_TEXT_STYLE;
  if (!text.trim()) return <LinearGradient {...SHADE.bottom} style={StyleSheet.absoluteFill} pointerEvents="none" />;

  const font = VISION_FONTS.find((f) => f.id === s.font) ?? VISION_FONTS[0];
  const color = VISION_COLORS.find((c) => c.id === s.color) ?? VISION_COLORS[0];
  const isLabel = color.id === 'label';
  const fontSize = font.id === 'sans' ? size * 0.9 : size;
  const textStyle: TextStyle = {
    fontFamily: font.family,
    fontSize,
    lineHeight: Math.round(fontSize * 1.28),
    letterSpacing: font.id === 'sans' ? 0 : -0.2,
    ...(isLabel ? null : styles.shadow),
    ...scriptSafeStyle(text, fontSize),
  };
  const justify = s.position === 'top' ? 'flex-start' : s.position === 'center' ? 'center' : 'flex-end';

  return (
    <View style={[StyleSheet.absoluteFill, { justifyContent: justify, padding }]} pointerEvents="none">
      {isLabel ? null : <LinearGradient {...SHADE[s.position]} style={StyleSheet.absoluteFill} />}
      <View style={[styles.textWrap, isLabel && [styles.label, { paddingHorizontal: padding * 0.8, paddingVertical: padding * 0.45 }]]}>
        <AppText color={color.text} align="center" numberOfLines={numberOfLines} style={textStyle}>
          {text}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  textWrap: { alignSelf: 'stretch' },
  label: { alignSelf: 'center', backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: radii.sm, maxWidth: '100%' },
  shadow: { textShadowColor: 'rgba(0,0,0,0.7)', textShadowRadius: 10, textShadowOffset: { width: 0, height: 1 } },
});
