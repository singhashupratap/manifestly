import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Dimensions, Modal, Pressable, StyleSheet, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import { useFocusEffect } from 'expo-router';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { AppText, Button, PressableScale } from '@/components/ui';
import { HIT_SLOP, radii, shadow, spacing } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';
import { track } from '@/services/analytics';
import { haptic } from '@/services/haptics';
import { useTourStore, type TourId } from '@/store/useTourStore';

/**
 * First-time-use coach marks: a short tour that dims the screen, rings one button at a time
 * and explains what it does. Screens wrap the parts to explain in <CoachTarget id="…">
 * and render one <CoachTour> with the steps. Each tour shows once (Profile can replay them).
 */

type ViewNode = ComponentRef<typeof View>;
const targets = new Map<string, ViewNode>();

/** Marks a part of the screen a tour step can point at. Adds no layout of its own beyond `style`. */
export function CoachTarget({ id, children, style }: { id: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View
      collapsable={false}
      style={style}
      ref={(node) => {
        if (node) targets.set(id, node);
        else targets.delete(id);
      }}
    >
      {children}
    </View>
  );
}

/** For a plain View that already exists: `<View ref={coachRef('home.actions')} collapsable={false}>`. */
export const coachRef = (id: string) => (node: ViewNode | null) => {
  if (node) targets.set(id, node);
  else targets.delete(id);
};

export interface CoachStep {
  /** CoachTarget id; leave out for a centred card (intro / outro). */
  target?: string;
  title: string;
  body: string;
}

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const HOLE_PAD = 6;
const START_DELAY_MS = 900;

function measure(id: string | undefined): Promise<Rect | null> {
  const node = id ? targets.get(id) : undefined;
  if (!node) return Promise.resolve(null);
  return new Promise((resolve) => {
    node.measureInWindow((x: number, y: number, width: number, height: number) => {
      const screenH = Dimensions.get('window').height;
      // Hidden or scrolled out of view: the step is skipped.
      const visible = width > 0 && height > 0 && y < screenH - 60 && y + height > 40;
      resolve(visible ? { x, y, width, height: Math.min(height, screenH - y - 8) } : null);
    });
  });
}

export interface CoachTourProps {
  id: TourId;
  steps: CoachStep[];
  /** Hold the tour back (e.g. while a sheet or paywall is open). */
  enabled?: boolean;
}

export function CoachTour({ id, steps, enabled = true }: CoachTourProps) {
  const seen = useTourStore((s) => !!s.seen[id]);
  const [focused, setFocused] = useState(false);
  const [index, setIndex] = useState<number | null>(null);
  const [rect, setRect] = useState<Rect | null>(null);
  const stepsRef = useRef(steps);
  stepsRef.current = steps;

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  // Start once the screen has settled; stop if the user leaves the screen.
  useEffect(() => {
    if (seen || !enabled || !focused) {
      setIndex(null);
      return undefined;
    }
    const t = setTimeout(() => setIndex(0), START_DELAY_MS);
    return () => clearTimeout(t);
  }, [seen, enabled, focused]);

  // Measure the current step's target; skip steps whose target is not on screen.
  useEffect(() => {
    if (index === null) return;
    let cancelled = false;
    const step = stepsRef.current[index];
    void measure(step?.target).then((r) => {
      if (cancelled) return;
      if (step?.target && !r) {
        setIndex((i) => (i === null ? null : i + 1 < stepsRef.current.length ? i + 1 : null));
        if (index + 1 >= stepsRef.current.length) useTourStore.getState().markSeen(id);
        return;
      }
      setRect(r);
    });
    return () => {
      cancelled = true;
    };
  }, [index, id]);

  const finish = (skipped: boolean) => {
    track('tour_finished', { tour: id, skipped, step: (index ?? 0) + 1, steps: steps.length });
    useTourStore.getState().markSeen(id);
    setIndex(null);
  };

  const next = () => {
    if (index === null) return;
    haptic.selection();
    if (index + 1 >= steps.length) finish(false);
    else {
      setRect(null);
      setIndex(index + 1);
    }
  };

  if (index === null || index >= steps.length) return null;
  const step = steps[index];
  const waiting = !!step.target && !rect;

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={() => finish(true)}>
      {waiting ? null : (
        <TourLayer key={index} step={step} rect={rect} index={index} total={steps.length} onNext={next} onSkip={() => finish(true)} />
      )}
    </Modal>
  );
}

function TourLayer({
  step,
  rect,
  index,
  total,
  onNext,
  onSkip,
}: {
  step: CoachStep;
  rect: Rect | null;
  index: number;
  total: number;
  onNext: () => void;
  onSkip: () => void;
}) {
  const { colors } = useAppTheme();
  const { width: W, height: H } = useWindowDimensions();
  const last = index + 1 >= total;
  const dim = 'rgba(12,8,28,0.72)';

  const hole = rect
    ? {
        x: Math.max(4, rect.x - HOLE_PAD),
        y: Math.max(4, rect.y - HOLE_PAD),
        w: Math.min(W - 8, rect.width + HOLE_PAD * 2),
        h: rect.height + HOLE_PAD * 2,
      }
    : null;
  const below = hole ? H - (hole.y + hole.h) > 250 || hole.y < 250 : false;
  const cardPos: ViewStyle = hole
    ? below
      ? { top: Math.min(hole.y + hole.h + 14, H - 260) }
      : { bottom: Math.max(H - hole.y + 14, 24) }
    : { top: H * 0.3 };

  return (
    <View style={StyleSheet.absoluteFill}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onNext} accessibilityRole="button" accessibilityLabel={last ? 'Finish tour' : 'Next tip'} />
      {hole ? (
        <>
          <View pointerEvents="none" style={[styles.dim, { backgroundColor: dim, top: 0, left: 0, right: 0, height: hole.y }]} />
          <View pointerEvents="none" style={[styles.dim, { backgroundColor: dim, top: hole.y + hole.h, left: 0, right: 0, bottom: 0 }]} />
          <View pointerEvents="none" style={[styles.dim, { backgroundColor: dim, top: hole.y, left: 0, width: hole.x, height: hole.h }]} />
          <View
            pointerEvents="none"
            style={[styles.dim, { backgroundColor: dim, top: hole.y, left: hole.x + hole.w, right: 0, height: hole.h }]}
          />
          <Animated.View
            entering={FadeIn.duration(250)}
            pointerEvents="none"
            style={[styles.ring, { left: hole.x, top: hole.y, width: hole.w, height: hole.h, borderColor: colors.gold }]}
          />
        </>
      ) : (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: dim }]} />
      )}

      <Animated.View
        entering={FadeInDown.duration(280)}
        style={[styles.card, shadow(3), cardPos, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
        accessibilityViewIsModal
      >
        <View style={styles.cardHead}>
          <AppText variant="overline" tone="primary">
            Tip {index + 1} of {total}
          </AppText>
          {!last ? (
            <PressableScale onPress={onSkip} hitSlop={HIT_SLOP} hapticStyle="selection" accessibilityRole="button" accessibilityLabel="Skip tour">
              <AppText variant="label" tone="muted">
                Skip
              </AppText>
            </PressableScale>
          ) : null}
        </View>
        <AppText variant="heading" accessibilityRole="header">
          {step.title}
        </AppText>
        <AppText variant="body" tone="muted">
          {step.body}
        </AppText>
        <View style={styles.footer}>
          <View style={styles.dots}>
            {Array.from({ length: total }, (_, i) => (
              <View key={i} style={[styles.dot, { backgroundColor: i === index ? colors.primary : colors.border }]} />
            ))}
          </View>
          <Button title={last ? 'Got it ✨' : 'Next'} size="md" onPress={onNext} style={styles.next} />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  dim: { position: 'absolute' },
  ring: { position: 'absolute', borderWidth: 2.5, borderRadius: radii.lg },
  card: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.xl,
    borderWidth: StyleSheet.hairlineWidth,
    gap: spacing.xs,
  },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.sm },
  dots: { flexDirection: 'row', gap: 5 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  next: { minWidth: 120 },
});
