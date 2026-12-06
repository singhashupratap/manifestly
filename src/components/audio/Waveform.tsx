import { StyleSheet, View } from 'react-native';

export const WAVEFORM_BARS = 40;

/** Live microphone level bars (newest on the right). Levels are 0–1. */
export function Waveform({ levels, color, height = 56 }: { levels: number[]; color: string; height?: number }) {
  const padded = [...Array(Math.max(0, WAVEFORM_BARS - levels.length)).fill(0), ...levels.slice(-WAVEFORM_BARS)];
  return (
    <View style={[styles.row, { height }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {padded.map((l: number, i) => (
        <View
          key={i}
          style={[styles.bar, { height: Math.max(4, l * height), backgroundColor: color, opacity: 0.35 + l * 0.65 }]}
        />
      ))}
    </View>
  );
}

/** Converts recorder metering (dBFS, about -160…0) to a 0–1 display level. */
export function meteringToLevel(db: number | undefined): number {
  if (db === undefined || !Number.isFinite(db)) return 0;
  return Math.min(1, Math.max(0, (db + 55) / 55));
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 2 },
  bar: { flex: 1, borderRadius: 2 },
});
