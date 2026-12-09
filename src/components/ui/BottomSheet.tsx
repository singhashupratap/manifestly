import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radii, spacing } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';
import { AppText } from './AppText';

export interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: ReactNode;
}

const OPEN = { damping: 26, stiffness: 240, mass: 0.9, overshootClamping: true } as const;
const CLOSE_MS = 240;

/**
 * Modal bottom sheet with a dimmed, tap-to-dismiss backdrop. It glides up on open, glides down
 * on close (it stays mounted until the exit finishes) and can be dragged down by its handle to close.
 */
export function BottomSheet({ visible, onClose, title, subtitle, children }: BottomSheetProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const { height: screenH } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const [mounted, setMounted] = useState(visible);
  const unmountTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // While gliding out, keep showing what was on screen (callers often clear the data on close).
  const shown = useRef({ title, subtitle, children });
  if (visible) shown.current = { title, subtitle, children };
  const content = shown.current;

  // Android: a translucent Modal in an edge-to-edge app is not resized by the keyboard, so
  // KeyboardAvoidingView does nothing there. Lift the sheet by the keyboard height ourselves.
  const [keyboardH, setKeyboardH] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'android' || !mounted) return;
    const show = Keyboard.addListener('keyboardDidShow', (e) => setKeyboardH(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardH(0));
    return () => {
      show.remove();
      hide.remove();
      setKeyboardH(0);
    };
  }, [mounted]);

  /** 0 = hidden, 1 = open. */
  const progress = useSharedValue(0);
  const sheetH = useSharedValue(screenH);
  const drag = useSharedValue(0);

  useEffect(() => {
    if (unmountTimer.current) clearTimeout(unmountTimer.current);
    if (visible) {
      setMounted(true);
      drag.value = 0;
      progress.value = reduceMotion ? withTiming(1, { duration: 150 }) : withSpring(1, OPEN);
    } else if (mounted) {
      progress.value = withTiming(0, { duration: CLOSE_MS, easing: Easing.in(Easing.cubic) });
      unmountTimer.current = setTimeout(() => setMounted(false), CLOSE_MS + 20);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);
  useEffect(() => () => {
    if (unmountTimer.current) clearTimeout(unmountTimer.current);
  }, []);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: progress.value * interpolate(drag.value, [0, sheetH.value], [1, 0.3], 'clamp'),
  }));
  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.value) * (sheetH.value + 40) + drag.value }],
  }));

  // Drag the handle/header down to dismiss; a short drag springs back.
  const pan = Gesture.Pan()
    .activeOffsetY(8)
    .onUpdate((e) => {
      drag.value = Math.max(0, e.translationY);
    })
    .onEnd((e) => {
      if (drag.value > Math.min(140, sheetH.value * 0.3) || e.velocityY > 900) {
        scheduleOnRN(onClose);
      } else {
        drag.value = withSpring(0, OPEN);
      }
    });

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <GestureHandlerRootView style={styles.root}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }, backdropStyle]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
        </Animated.View>
        <KeyboardAvoidingView
          style={[styles.avoider, keyboardH > 0 && { paddingBottom: keyboardH }]}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          pointerEvents="box-none"
        >
          <Animated.View
            onLayout={(e) => {
              sheetH.value = e.nativeEvent.layout.height;
            }}
            style={[
              styles.sheet,
              { backgroundColor: colors.surfaceElevated, paddingBottom: (keyboardH > 0 ? 0 : insets.bottom) + spacing.lg },
              keyboardH > 0 && { maxHeight: screenH - keyboardH - insets.top - spacing.lg },
              sheetStyle,
            ]}
            accessibilityViewIsModal
          >
            <GestureDetector gesture={pan}>
              <View style={styles.grab} accessibilityHint="Drag down to close">
                <View style={[styles.handle, { backgroundColor: colors.border }]} />
                {content.title ? (
                  <View style={styles.header}>
                    <AppText variant="title" style={styles.title} accessibilityRole="header">
                      {content.title}
                    </AppText>
                    {content.subtitle ? (
                      <AppText variant="body" tone="muted">
                        {content.subtitle}
                      </AppText>
                    ) : null}
                  </View>
                ) : null}
              </View>
            </GestureDetector>
            {content.children}
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  avoider: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: radii.xxl,
    borderTopRightRadius: radii.xxl,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    gap: spacing.lg,
    maxHeight: '88%',
  },
  grab: { gap: spacing.lg, paddingTop: spacing.xs },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3 },
  header: { gap: spacing.xxs },
  title: { fontSize: 22, lineHeight: 30 },
});
