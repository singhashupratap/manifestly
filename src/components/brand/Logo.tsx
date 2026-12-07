import { useId } from 'react';
import Svg, { Defs, G, LinearGradient, Mask, Path, Rect, Stop } from 'react-native-svg';

/**
 * The Manifestly lotus. Same drawing as the app icon (scripts/generate-icons.mjs).
 * `badge` (default): gold lotus on the indigo app-icon tile. `color`: the bare mark in one colour.
 */
const LAYERS = [
  'M500 644 C408 707.3 449.4 820.3 500 870 C550.6 820.3 592 707.3 500 644Z',
  'M460 646 C445.2 441 207.7 335.4 70 330 C103.9 463.6 256.4 674.1 460 646Z',
  'M540 646 C554.8 441 792.3 335.4 930 330 C896.1 463.6 743.6 674.1 540 646Z',
  'M482 640 C553.5 426.5 357.3 222.1 220 160 C198 309.1 263.8 584.7 482 640Z',
  'M518 640 C446.5 426.5 642.7 222.1 780 160 C802 309.1 736.2 584.7 518 640Z',
  'M500 640 C690 472 604.5 172 500 40 C395.5 172 310 472 500 640Z',
  'M500 646 C385.9 540.2 171 579.7 75 625 C166 679.6 376.1 740 500 646Z',
  'M500 646 C614.1 540.2 829 579.7 925 625 C834 679.6 623.9 740 500 646Z',
  'M500 175 C540 260 650 320 650 445 C650 550 580 615 500 632 C420 615 350 550 350 445 C350 320 460 260 500 175Z',
];
const STAR = 'M500 300 Q509 420 610 432 Q509 444 500 565 Q491 444 390 432 Q491 420 500 300Z';
const STROKE = 22;

export function Logo({ size = 72, color, badge = color === undefined }: { size?: number; color?: string; badge?: boolean }) {
  const uid = useId().replace(/:/g, '');
  const ink = color ?? `url(#${uid}g)`;
  const scale = badge ? 0.68 : 0.92;
  const transform = `translate(${500 - 500 * scale} ${500 - 470 * scale}) scale(${scale})`;
  return (
    <Svg width={size} height={size} viewBox="0 0 1000 1000" accessibilityRole="image" accessibilityLabel="Manifestly logo">
      <Defs>
        <LinearGradient id={`${uid}g`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FBE3A6" />
          <Stop offset="0.55" stopColor="#F2C978" />
          <Stop offset="1" stopColor="#E2B062" />
        </LinearGradient>
        <LinearGradient id={`${uid}bg`} x1="0" y1="1" x2="1" y2="0">
          <Stop offset="0" stopColor="#1F1F4A" />
          <Stop offset="0.55" stopColor="#34306B" />
          <Stop offset="1" stopColor="#7A6DB8" />
        </LinearGradient>
        {LAYERS.map((_, i) => (
          <Mask key={i} id={`${uid}m${i}`} maskUnits="userSpaceOnUse" x="-200" y="-200" width="1400" height="1400">
            <Rect x="-200" y="-200" width="1400" height="1400" fill="white" />
            {LAYERS.slice(i + 1).map((d, j) => (
              <Path key={j} d={d} fill="black" />
            ))}
          </Mask>
        ))}
      </Defs>
      {badge ? <Rect width="1000" height="1000" rx="225" fill={`url(#${uid}bg)`} /> : null}
      <G transform={transform}>
        {LAYERS.map((d, i) => (
          <Path key={i} d={d} fill="none" stroke={ink} strokeWidth={size < 120 ? 30 : STROKE} strokeLinejoin="round" mask={`url(#${uid}m${i})`} />
        ))}
        <Path d={STAR} fill={ink} />
      </G>
    </Svg>
  );
}
