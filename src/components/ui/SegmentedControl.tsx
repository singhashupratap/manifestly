import { StyleSheet, View } from 'react-native';
import { radii, shadow } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';
import { AppText } from './AppText';
import { PressableScale } from './PressableScale';

export interface SegmentedControlProps<T extends string> {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

export function SegmentedControl<T extends string>({ options, value, onChange }: SegmentedControlProps<T>) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.wrap, { backgroundColor: colors.backgroundAlt }]} accessibilityRole="tablist">
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <PressableScale
            key={o.value}
            onPress={() => onChange(o.value)}
            hapticStyle="selection"
            pressedScale={0.98}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            style={[styles.item, selected && { backgroundColor: colors.surface }, selected && shadow(1)]}
          >
            <AppText variant="label" tone={selected ? 'default' : 'muted'}>
              {o.label}
            </AppText>
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', padding: 4, borderRadius: radii.pill },
  item: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: radii.pill },
});
