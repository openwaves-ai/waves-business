/**
 * The app's motion, in one place.
 *
 * Motion is a response, not a scene: entrances are short, the count keeps to
 * well under a second, and a press answers under the finger. Animations are
 * skipped when the OS asks for reduced motion (`useReducedMotion`).
 *
 * The pure maths lives at the bottom, exported, because a count that lands on
 * the wrong number or a stagger that never stops is a bug you want to catch in
 * a test rather than by watching the screen.
 */

import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { Pressable, type PressableProps, type View, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
  type EntryExitAnimationFunction,
} from 'react-native-reanimated';

import { minorUnitScale, type CurrencyCode } from '@waves/core';

import { useReducedMotion } from './reducedMotion';
import { rollFrame } from './motionMath';

export { easeOutCubic, lerpBig, rollFrame } from './motionMath';

/** How long a figure takes to roll to its new value. */
export const ROLL_MS = 400;

/**
 * A money total or counter that rolls to its new value instead of jumping.
 * Returns the figure to draw this frame; the caller formats it exactly as it
 * formats the real value, so the last frame is the real figure, byte for byte.
 * The first value shows at once (only changes roll), and reduced motion never rolls.
 * Pass `currency` to step in whole major units (no paise flicker mid-roll).
 */
export function useRollingAmount(target: bigint, currency?: string): bigint {
  const reduceMotion = useReducedMotion();
  const [shown, setShown] = useState(target);
  const shownRef = useRef(target);
  let unit = 1n;
  try {
    if (currency) unit = minorUnitScale(currency as CurrencyCode);
  } catch {
    // An unknown or not-yet-loaded currency: step in minor units.
  }
  // A new unit (currency) is a different figure, not a change: show it at once, no roll.
  const [seenCurrency, setSeenCurrency] = useState(currency);
  if (seenCurrency !== currency) {
    setSeenCurrency(currency);
    setShown(target);
  } else if (reduceMotion && shown !== target) {
    setShown(target); // keep the stored figure current for when motion comes back
  }
  const currencyRef = useRef(currency);
  useEffect(() => {
    if (currencyRef.current !== currency) {
      currencyRef.current = currency;
      shownRef.current = target;
      return;
    }
    if (reduceMotion) {
      shownRef.current = target;
      return;
    }
    const from = shownRef.current;
    if (from === target) return;
    let frame = 0;
    const start = Date.now();
    const tick = () => {
      const next = rollFrame(from, target, (Date.now() - start) / ROLL_MS, unit);
      shownRef.current = next;
      setShown(next);
      if (next !== target) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, reduceMotion, unit, currency]);
  return reduceMotion ? target : shown;
}

/**
 * A short opacity crossfade between a skeleton value and the real one it
 * stands in for — both stay mounted across the swap, which is what lets the
 * dissolve happen in place instead of the layout jumping as one unmounts and
 * the other takes its spot. The same device `ScreenHero`'s `useHeroCrossfade`
 * uses for its title/selection swap, generalised to a plain before/after pair
 * with no translate, since a figure or a bar settling into its final value
 * has nowhere to travel from. Off entirely under reduced motion, where the
 * swap is a hard cut rather than a dissolve.
 */
export function useCrossfade(active: boolean, duration = 180) {
  const reduceMotion = useReducedMotion();
  const sel = useSharedValue(active ? 1 : 0);
  useEffect(() => {
    sel.set(reduceMotion ? (active ? 1 : 0) : withTiming(active ? 1 : 0, { duration }));
  }, [active, reduceMotion, sel, duration]);
  const fromStyle = useAnimatedStyle(() => ({ opacity: 1 - sel.get() }));
  const toStyle = useAnimatedStyle(() => ({ opacity: sel.get() }));
  return { fromStyle, toStyle };
}

/** Strong ease-out for entrances and anything answering a touch. */
export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
/** A small, rare pop (money arrived, a choice made). Slight overshoot, never on frequent controls. */
export const SPRING_POP = { duration: 400, dampingRatio: 0.7 } as const;

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** The spring a press answers with: quick, barely overshooting, back to rest. */
const PRESS_SPRING = { damping: 18, stiffness: 280, mass: 0.5 } as const;

/**
 * A pressable that dips under the finger.
 *
 * Replaces the flat opacity blink with a spring scale, which is the difference
 * between a card that registers a tap and one that feels like a button.
 */
export function PressableScale({
  children,
  style,
  pressedScale = 0.96,
  onPressIn,
  onPressOut,
  ...rest
}: Omit<PressableProps, 'style'> & {
  children: ReactNode;
  style?: ViewStyle;
  pressedScale?: number;
  ref?: Ref<View>;
}) {
  const reduceMotion = useReducedMotion();
  // `.get()`/`.set()` rather than `.value`: the same shared value, through the
  // method API Reanimated 4 added — a call, not an assignment to a property the
  // React compiler treats as immutable and refuses inside a handler.
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  return (
    <AnimatedPressable
      style={[animatedStyle, style]}
      onPressIn={(event) => {
        if (!reduceMotion) scale.set(withSpring(pressedScale, PRESS_SPRING));
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        if (!reduceMotion) scale.set(withSpring(1, PRESS_SPRING));
        onPressOut?.(event);
      }}
      {...rest}
    >
      {children}
    </AnimatedPressable>
  );
}

/** A small element arriving with a pop: starts at 60% and a touch transparent, overshoots slightly. */
export function popEntering(delay = 0): EntryExitAnimationFunction {
  return () => {
    'worklet';
    return {
      initialValues: { opacity: 0, transform: [{ scale: 0.6 }] },
      animations: {
        opacity: withDelay(delay, withTiming(1, { duration: 140 })),
        transform: [{ scale: withDelay(delay, withSpring(1, SPRING_POP)) }],
      },
    };
  };
}
