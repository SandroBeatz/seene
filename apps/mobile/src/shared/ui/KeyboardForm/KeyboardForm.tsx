/**
 * Keyboard handling for a form column: `KeyboardFormRoot` > [header] >
 * `KeyboardFormScroll` > `KeyboardFormFooter`. `FormScreen` is built from these; use
 * them directly only for a form with its own layout.
 *
 * Why not `KeyboardAwareScrollView` + `KeyboardStickyView`: they assume the form
 * reaches the bottom of the window and that the whole keyboard covers it. A form sheet
 * with a detent below the top (and a @gorhom sheet) is lifted by the system together
 * with the keyboard, so they moved the footer and scrolled the content by the
 * keyboard height a second time: the footer landed over the field and the field went
 * up under the sheet's bar (issue #115). Here the root measures its real position in
 * the window (native, so the system lift is included) and everything moves only by the
 * part of the keyboard that actually covers the form.
 *
 * - The footer rides on the keyboard frame by frame, by the covered part only.
 * - The scroll content gets room for the hidden part, and once the keyboard has
 *   settled (or the focus moves to another field, or a multiline field grows) the
 *   focused field is scrolled above the footer and the keyboard.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';
import {
  findNodeHandle,
  StyleSheet as RNStyleSheet,
  View,
  type ScrollViewProps,
  type ViewProps,
} from 'react-native';
import {
  KeyboardControllerNative,
  useFocusedInputHandler,
  useKeyboardHandler,
  useReanimatedFocusedInput,
  useReanimatedKeyboardAnimation,
  useWindowDimensions,
} from 'react-native-keyboard-controller';
import Reanimated, {
  runOnJS,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { HeaderHeightContext, NavigationContext } from 'expo-router/react-navigation';
import { footerRise, hiddenBelow, keyboardCover, revealDelta } from './geometry';

/** Space kept between the focused field and the footer / keyboard. */
const FIELD_MARGIN = 16;
/** A field taller than this is followed by its caret, not by its bottom edge. */
const TALL_FIELD = 120;

interface KeyboardFormContextValue {
  /** Keyboard points over the root's bottom edge, frame by frame. */
  cover: SharedValue<number>;
  /** Footer's `slack`, or -1 without a footer. */
  footerSlack: SharedValue<number>;
  /** The keyboard height the current transition ends at (0 = closed). */
  keyboardTarget: SharedValue<number>;
  /** Re-reads the root's position in the window; resolves the cover for `keyboard`. */
  measure: (keyboard: number) => Promise<number>;
  /** Registered by the scroll: makes the focused field visible. */
  revealRef: { current: (() => void) | null };
}

const KeyboardFormContext = createContext<KeyboardFormContextValue | null>(null);

function useKeyboardForm(): KeyboardFormContextValue {
  const context = useContext(KeyboardFormContext);
  if (!context) throw new Error('KeyboardForm parts must be inside KeyboardFormRoot');
  return context;
}

async function windowFrame(tag: number | null) {
  if (tag === null || tag < 0) return null;
  try {
    return await KeyboardControllerNative.viewPositionInWindow(tag);
  } catch {
    return null;
  }
}

export function KeyboardFormRoot({ children, onLayout, ...rest }: ViewProps) {
  const ref = useRef<View>(null);
  const { height: windowHeight } = useWindowDimensions();
  const { height: keyboardFrame } = useReanimatedKeyboardAnimation();
  const rootBottom = useSharedValue(-1);
  const footerSlack = useSharedValue(-1);
  const keyboardTarget = useSharedValue(0);
  const revealRef = useRef<(() => void) | null>(null);
  const busy = useRef(false);

  const cover = useDerivedValue(
    () => keyboardCover(rootBottom.get(), windowHeight, -keyboardFrame.get()),
    [windowHeight],
  );

  const measure = useCallback(
    async (keyboard: number) => {
      const frame = await windowFrame(findNodeHandle(ref.current));
      if (frame) rootBottom.set(frame.y + frame.height);
      return keyboardCover(rootBottom.get(), windowHeight, keyboard);
    },
    [rootBottom, windowHeight],
  );

  // While the keyboard moves the sheet may move with it: keep re-reading the position
  // (one request at a time); the final read after the transition is never skipped.
  const track = useCallback(() => {
    if (busy.current) return;
    busy.current = true;
    void measure(0).finally(() => {
      busy.current = false;
    });
  }, [measure]);
  const settle = useCallback(
    (keyboard: number) => {
      void measure(keyboard).then(() => {
        if (keyboard > 0) revealRef.current?.();
      });
    },
    [measure],
  );

  useKeyboardHandler(
    {
      onStart: (e) => {
        'worklet';
        keyboardTarget.set(e.height);
        runOnJS(track)();
      },
      onMove: () => {
        'worklet';
        runOnJS(track)();
      },
      onEnd: (e) => {
        'worklet';
        keyboardTarget.set(e.height);
        runOnJS(settle)(e.height);
      },
    },
    [track, settle],
  );

  // A field focused on mount opens the keyboard while the sheet is still sliding in:
  // read the position again once the screen has arrived.
  const navigation = useContext(NavigationContext);
  useEffect(() => {
    if (!navigation) return;
    const onEnd = () => settle(keyboardTarget.get());
    const targets = [navigation, navigation.getParent()].filter(
      (target): target is NonNullable<typeof target> => !!target,
    );
    const subscriptions = targets.map((target) =>
      // `transitionEnd` is a native-stack event; the base type does not list it.
      (target.addListener as (event: string, callback: () => void) => () => void)(
        'transitionEnd',
        onEnd,
      ),
    );
    return () => subscriptions.forEach((unsubscribe) => unsubscribe());
  }, [navigation, settle, keyboardTarget]);

  const value = useMemo(
    () => ({ cover, footerSlack, keyboardTarget, measure, revealRef }),
    [cover, footerSlack, keyboardTarget, measure],
  );

  return (
    <KeyboardFormContext.Provider value={value}>
      <View
        ref={ref}
        collapsable={false}
        onLayout={(e) => {
          onLayout?.(e);
          settle(keyboardTarget.get());
        }}
        {...rest}>
        {children}
      </View>
    </KeyboardFormContext.Provider>
  );
}

export type KeyboardFormScrollProps = Omit<ScrollViewProps, 'onScroll'>;

export function KeyboardFormScroll({
  children,
  contentContainerStyle,
  contentInsetAdjustmentBehavior,
  ...rest
}: KeyboardFormScrollProps) {
  const { cover, footerSlack, keyboardTarget, measure, revealRef } = useKeyboardForm();
  const scrollRef = useAnimatedRef<Reanimated.ScrollView>();
  const offset = useSharedValue(0);
  /** Room kept under the content while the keyboard is up. */
  const reserved = useSharedValue(0);
  const caret = useSharedValue<{ target: number; y: number } | null>(null);
  const { input } = useReanimatedFocusedInput();
  const headerHeight = useContext(HeaderHeightContext) ?? 0;
  // Under a translucent bar the content starts below it, inside the scroll frame.
  const topInset =
    process.env.EXPO_OS === 'ios' && contentInsetAdjustmentBehavior !== 'never' ? headerHeight : 0;

  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      offset.set(e.contentOffset.y);
    },
  });

  const reveal = useCallback(async () => {
    const field = input.get();
    const keyboard = keyboardTarget.get();
    const scrollTag = findNodeHandle(scrollRef.current);
    if (!field || keyboard <= 0 || field.parentScrollViewTarget !== scrollTag) return;
    const [fieldFrame, scrollFrame, cover] = await Promise.all([
      windowFrame(field.target),
      windowFrame(scrollTag),
      measure(keyboard),
    ]);
    if (!scrollFrame) return;
    const top = fieldFrame?.y ?? field.layout.absoluteY;
    const height = fieldFrame?.height ?? field.layout.height;
    const hidden = hiddenBelow(cover, footerSlack.get());
    reserved.set(Math.max(reserved.get(), hidden));
    const visibleTop = scrollFrame.y + topInset + FIELD_MARGIN;
    const visibleBottom = scrollFrame.y + scrollFrame.height - hidden - FIELD_MARGIN;
    const lastCaret = caret.get();
    const caretY = lastCaret?.target === field.target ? lastCaret.y : null;
    const bottom =
      height > TALL_FIELD && caretY !== null
        ? top + Math.min(height, caretY + FIELD_MARGIN)
        : top + height;
    const delta = revealDelta(top, bottom, visibleTop, visibleBottom);
    if (delta > 0) scrollRef.current?.scrollTo({ y: offset.get() + delta, animated: true });
  }, [input, keyboardTarget, scrollRef, measure, footerSlack, reserved, topInset, caret, offset]);

  useEffect(() => {
    revealRef.current = () => void reveal();
    return () => {
      revealRef.current = null;
    };
  }, [reveal, revealRef]);
  const revealNow = useCallback(() => void reveal(), [reveal]);

  useKeyboardHandler(
    {
      onStart: (e) => {
        'worklet';
        // Room for the worst case (the whole keyboard over the form) up front, so the
        // reveal can scroll as far as it needs; the real cover is usually smaller.
        reserved.set(
          e.height > 0 ? Math.max(reserved.get(), hiddenBelow(e.height, footerSlack.get())) : 0,
        );
      },
    },
    [],
  );

  // Another field focused, or the focused one grew (multiline), with the keyboard up.
  useAnimatedReaction(
    () => input.get(),
    (current, previous) => {
      if (!current || keyboardTarget.get() <= 0) return;
      if (
        current.target !== previous?.target ||
        current.layout.height !== previous?.layout.height
      ) {
        runOnJS(revealNow)();
      }
    },
    [revealNow],
  );
  useFocusedInputHandler(
    {
      onSelectionChange: (e) => {
        'worklet';
        caret.set({ target: e.target, y: e.selection.end.y });
      },
    },
    [],
  );

  // A zero-height spacer must not add the container's gap.
  const gap = useMemo(() => {
    const flat = RNStyleSheet.flatten(contentContainerStyle) ?? {};
    const value = flat.rowGap ?? flat.gap ?? 0;
    return typeof value === 'number' ? value : 0;
  }, [contentContainerStyle]);
  const spacer = useAnimatedStyle(() => ({
    height: Math.max(reserved.get(), hiddenBelow(cover.get(), footerSlack.get())),
  }));

  return (
    <Reanimated.ScrollView
      ref={scrollRef}
      onScroll={onScroll}
      scrollEventThrottle={16}
      contentContainerStyle={contentContainerStyle}
      contentInsetAdjustmentBehavior={contentInsetAdjustmentBehavior}
      {...rest}>
      {children}
      <Reanimated.View style={[{ marginTop: -gap }, spacer]} pointerEvents="none" />
    </Reanimated.ScrollView>
  );
}

export interface KeyboardFormFooterProps extends ViewProps {
  /** The part of the footer's bottom padding that may slip behind the keyboard. */
  slack?: number;
  children: ReactNode;
}

export function KeyboardFormFooter({
  slack = 0,
  style,
  children,
  ...rest
}: KeyboardFormFooterProps) {
  const { cover, footerSlack } = useKeyboardForm();
  useEffect(() => {
    footerSlack.set(slack);
    return () => {
      footerSlack.set(-1);
    };
  }, [slack, footerSlack]);
  const rise = useAnimatedStyle(() => ({
    transform: [{ translateY: -footerRise(cover.get(), slack) }],
  }));
  return (
    <Reanimated.View style={[style, rise]} {...rest}>
      {children}
    </Reanimated.View>
  );
}
