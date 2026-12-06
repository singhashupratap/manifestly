import { memo, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { mediaUri } from '@/services/mediaFiles';
import type { BackgroundTheme } from '@/types';
import { GlowOrb } from './GlowOrb';

export interface ThemeBackgroundProps {
  theme: BackgroundTheme;
  /** Disable motion for small previews / thumbnails and image export. */
  animated?: boolean;
}

/**
 * Renders a background theme: its gradient plus the subtle motion layer that makes
 * premium themes feel alive. Sized to its parent (use absoluteFill or explicit dimensions).
 */
export const ThemeBackground = memo(function ThemeBackground({ theme, animated = true }: ThemeBackgroundProps) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const reduceMotion = useReducedMotion();
  const live = animated && !reduceMotion;
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== size.width || height !== size.height) setSize({ width, height });
  };

  return (
    <View style={StyleSheet.absoluteFill} onLayout={onLayout} pointerEvents="none">
      {theme.image ? <Image source={{ uri: mediaUri(theme.image) }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} /> : null}
      <LinearGradient
        colors={theme.colors}
        locations={theme.locations}
        start={theme.start}
        end={theme.end}
        style={StyleSheet.absoluteFill}
      />
      {size.width > 0 && theme.motion !== 'none' ? (
        <MotionLayer theme={theme} width={size.width} height={size.height} live={live} />
      ) : null}
    </View>
  );
});

function useLoop(live: boolean, duration: number, delay = 0) {
  const v = useSharedValue(0);
  useEffect(() => {
    if (!live) {
      v.value = 0.5;
      return;
    }
    v.value = withDelay(delay, withRepeat(withTiming(1, { duration, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [live, duration, delay, v]);
  return v;
}

interface LayerProps {
  theme: BackgroundTheme;
  width: number;
  height: number;
  live: boolean;
}

function MotionLayer(props: LayerProps) {
  switch (props.theme.motion) {
    case 'shimmer':
      return <Shimmer {...props} />;
    case 'aurora':
      return <Aurora {...props} />;
    case 'waves':
      return <Waves {...props} />;
    case 'drift':
      return <Drift {...props} />;
    case 'twinkle':
      return <Twinkle {...props} />;
    default:
      return null;
  }
}

/** A soft diagonal band of light sweeping across, like silk catching light. */
function Shimmer({ width, height, live, theme }: LayerProps) {
  const sweep = useSharedValue(0);
  useEffect(() => {
    if (!live) return;
    sweep.value = withRepeat(withTiming(1, { duration: 6500, easing: Easing.inOut(Easing.quad) }), -1, false);
  }, [live, sweep]);
  const bandWidth = width * 0.9;
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: -bandWidth * 1.5 + sweep.value * (width + bandWidth * 2.5) }, { rotate: '20deg' }],
  }));
  const glint = theme.isLight ? 'rgba(255,255,255,0.45)' : 'rgba(255,240,200,0.12)';
  return (
    <Animated.View style={[{ position: 'absolute', top: -height * 0.25, width: bandWidth, height: height * 1.5 }, style]}>
      <LinearGradient
        colors={['transparent', glint, 'transparent']}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  );
}

function Orb({
  progress,
  size,
  color,
  opacity,
  x,
  y,
  dx,
  dy,
  scale = 0.12,
}: {
  progress: SharedValue<number>;
  size: number;
  color: string;
  opacity: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  scale?: number;
}) {
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: (progress.value - 0.5) * dx },
      { translateY: (progress.value - 0.5) * dy },
      { scale: 1 + (progress.value - 0.5) * scale },
    ],
  }));
  return (
    <Animated.View style={[{ position: 'absolute', left: x - size / 2, top: y - size / 2 }, style]}>
      <GlowOrb size={size} color={color} opacity={opacity} />
    </Animated.View>
  );
}

/** Slow-moving curtains of coloured light. */
function Aurora({ width, height, live, theme }: LayerProps) {
  const a = useLoop(live, 11000);
  const b = useLoop(live, 14000, 1200);
  const c = useLoop(live, 9000, 600);
  const big = Math.max(width, height);
  return (
    <>
      <Orb progress={a} size={big * 0.9} color={theme.accent} opacity={0.32} x={width * 0.2} y={height * 0.25} dx={width * 0.35} dy={height * 0.1} />
      <Orb progress={b} size={big * 0.8} color="#8A5CFF" opacity={0.35} x={width * 0.85} y={height * 0.45} dx={-width * 0.3} dy={height * 0.12} />
      <Orb progress={c} size={big * 0.6} color="#3DD6C6" opacity={0.25} x={width * 0.4} y={height * 0.8} dx={width * 0.25} dy={-height * 0.08} />
    </>
  );
}

/** Gentle horizontal swells of light rolling up the lower half. */
function Waves({ width, height, live, theme }: LayerProps) {
  const a = useLoop(live, 7000);
  const b = useLoop(live, 9000, 1500);
  const tint = theme.isLight ? 'rgba(255,255,255,0.35)' : 'rgba(180,240,255,0.14)';
  return (
    <>
      <WaveBand progress={a} top={height * 0.55} width={width} height={height * 0.25} tint={tint} />
      <WaveBand progress={b} top={height * 0.72} width={width} height={height * 0.25} tint={tint} />
    </>
  );
}

function WaveBand({
  progress,
  top,
  width,
  height,
  tint,
}: {
  progress: SharedValue<number>;
  top: number;
  width: number;
  height: number;
  tint: string;
}) {
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: (progress.value - 0.5) * 36 }] }));
  return (
    <Animated.View style={[{ position: 'absolute', top, left: -width * 0.15, width: width * 1.3, height }, style]}>
      <LinearGradient colors={['transparent', tint, 'transparent']} style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
}

/** Morning mist drifting sideways. */
function Drift({ width, height, live, theme }: LayerProps) {
  const a = useLoop(live, 16000);
  const b = useLoop(live, 12000, 2000);
  const mist = theme.isLight ? '#FFFFFF' : theme.accent;
  const big = Math.max(width, height);
  return (
    <>
      <Orb progress={a} size={big * 0.7} color={mist} opacity={theme.isLight ? 0.5 : 0.18} x={width * 0.15} y={height * 0.3} dx={width * 0.5} dy={0} scale={0.05} />
      <Orb progress={b} size={big * 0.6} color={mist} opacity={theme.isLight ? 0.45 : 0.14} x={width * 0.9} y={height * 0.7} dx={-width * 0.45} dy={0} scale={0.05} />
    </>
  );
}

/** Deterministic starfield with individually twinkling stars. */
function Twinkle({ width, height, live }: LayerProps) {
  const stars = useMemo(() => {
    let seed = 42;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    return Array.from({ length: 28 }, (_, i) => ({
      id: i,
      x: rnd() * width,
      y: rnd() * height * 0.85,
      size: 1.5 + rnd() * 2.5,
      duration: 1800 + rnd() * 2600,
      delay: rnd() * 2000,
    }));
  }, [width, height]);
  return (
    <>
      {stars.map(({ id, ...s }) => (
        <Star key={id} {...s} live={live} />
      ))}
    </>
  );
}

function Star({ x, y, size, duration, delay, live }: { x: number; y: number; size: number; duration: number; delay: number; live: boolean }) {
  const p = useLoop(live, duration, delay);
  const style = useAnimatedStyle(() => ({ opacity: 0.25 + p.value * 0.75 }));
  return (
    <Animated.View
      style={[
        { position: 'absolute', left: x, top: y, width: size, height: size, borderRadius: size / 2, backgroundColor: '#FFFFFF' },
        style,
      ]}
    />
  );
}
