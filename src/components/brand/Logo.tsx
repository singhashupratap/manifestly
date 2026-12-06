import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

/** Brand mark: a rising sun inside an open circle with a four-point spark ("see, say, feel"). */
export function Logo({ size = 72, color }: { size?: number; color?: string }) {
  const stroke = color ?? 'url(#logoGrad)';
  return (
    <Svg width={size} height={size} viewBox="0 0 72 72" accessibilityRole="image" accessibilityLabel="Manifest logo">
      <Defs>
        <LinearGradient id="logoGrad" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#B7A8FF" />
          <Stop offset="0.55" stopColor="#7C6CF2" />
          <Stop offset="1" stopColor="#D9B45A" />
        </LinearGradient>
      </Defs>
      <Circle cx="36" cy="36" r="30" stroke={stroke} strokeWidth="2.5" fill="none" />
      <Path d="M18 44 A18 18 0 0 1 54 44" stroke={stroke} strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <Path d="M14 50 H58" stroke={stroke} strokeWidth="2.5" strokeLinecap="round" />
      <Path
        d="M36 14 C37 21 39 23 46 24 C39 25 37 27 36 34 C35 27 33 25 26 24 C33 23 35 21 36 14 Z"
        fill={stroke}
      />
    </Svg>
  );
}
