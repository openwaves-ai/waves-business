/**
 * The app's motion components: each plays its entrance or press spring, and
 * each stands still when the OS asks for reduced motion.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PressableScale } from '../src/lib/anim';
import { renderHook, type FakeElement } from './support/fakeReact';

vi.mock('react', async () => (await import('./support/fakeReact')).reactModule());
vi.mock('react/jsx-runtime', async () => (await import('./support/fakeReact')).jsxModule());

const env = vi.hoisted(() => ({ reduce: false }));

vi.mock('react-native', () => ({ Pressable: 'Pressable' }));
vi.mock('../src/lib/reducedMotion', () => ({ useReducedMotion: () => env.reduce }));
vi.mock('react-native-reanimated', async () => {
  const react = await import('./support/fakeReact');
  const fade = (duration = 0, delay = 0) => ({
    kind: 'FadeInDown',
    duration: (d: number) => fade(d, delay),
    easing: () => fade(duration, delay),
    delay: (d: number) => fade(duration, d),
    value: { duration, delay },
  });
  return {
    default: {
      View: 'Animated.View',
      createAnimatedComponent: (c: unknown) => `Animated(${String(c)})`,
    },
    FadeInDown: fade(),
    Easing: { bezier: () => 'bezier' },
    withDelay: (_d: number, v: unknown) => v,
    useSharedValue: (initial: number) => {
      const ref = react.useRef({ v: initial as unknown });
      return {
        get: () => ref.current.v,
        set: (next: unknown) => {
          ref.current.v = next;
        },
      };
    },
    useAnimatedStyle: (fn: () => unknown) => ({ animated: fn }),
    withSpring: (to: number, config: unknown) => ({ spring: to, config }),
    withTiming: (to: number, config: unknown) => ({ timing: to, config }),
  };
});

beforeEach(() => {
  env.reduce = false;
});

describe('PressableScale', () => {
  it('dips under the finger and springs back, passing the events on', () => {
    const onPressIn = vi.fn();
    const onPressOut = vi.fn();
    const el = renderHook(() =>
      PressableScale({ children: 'x', onPressIn, onPressOut, style: { margin: 1 } }),
    ).result.current as FakeElement;
    expect(el.type).toBe('Animated(Pressable)');
    const [animated, own] = el.props.style as [{ animated: () => unknown }, unknown];
    expect(own).toEqual({ margin: 1 });
    expect(animated.animated()).toEqual({ transform: [{ scale: 1 }] });

    (el.props.onPressIn as (e: unknown) => void)('in');
    expect(animated.animated()).toMatchObject({ transform: [{ scale: { spring: 0.96 } }] });
    expect(onPressIn).toHaveBeenCalledWith('in');

    (el.props.onPressOut as (e: unknown) => void)('out');
    expect(animated.animated()).toMatchObject({ transform: [{ scale: { spring: 1 } }] });
    expect(onPressOut).toHaveBeenCalledWith('out');
  });

  it('stays still under reduced motion, and tolerates having no handlers', () => {
    env.reduce = true;
    const el = renderHook(() => PressableScale({ children: 'x' })).result.current as FakeElement;
    const [animated] = el.props.style as [{ animated: () => unknown }];
    (el.props.onPressIn as (e: unknown) => void)('in');
    (el.props.onPressOut as (e: unknown) => void)('out');
    expect(animated.animated()).toEqual({ transform: [{ scale: 1 }] });
  });
});
