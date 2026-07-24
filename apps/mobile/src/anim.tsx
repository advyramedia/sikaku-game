import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, type ViewStyle, type StyleProp } from 'react-native';

/**
 * Global "Reduce Motion" flag. These animation primitives are used in dozens of
 * places without access to the player profile, so the accessibility preference
 * is mirrored here as a module-level flag (set once from the profile in the app
 * provider). When on, entrances render in their final state instantly and all
 * looping/idle/press animations are suppressed — no motion anywhere.
 */
let REDUCED_MOTION = false;
export function setReducedMotion(on: boolean): void {
  REDUCED_MOTION = on;
}
export function reducedMotionEnabled(): boolean {
  return REDUCED_MOTION;
}

/** Fade + slide-up on mount. Use for staggered card/list entrances. */
export function Reveal({
  delay = 0,
  from = 14,
  duration = 380,
  style,
  children,
}: {
  delay?: number;
  from?: number;
  duration?: number;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const v = useRef(new Animated.Value(REDUCED_MOTION ? 1 : 0)).current;
  useEffect(() => {
    if (REDUCED_MOTION) return; // land in the final state instantly, no travel
    const a = Animated.timing(v, { toValue: 1, duration, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [v, delay, duration]);
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] });
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY }] }]}>{children}</Animated.View>;
}

/** Springy scale-in pop. Use for badges, icons, small cards. */
export function Pop({
  delay = 0,
  style,
  children,
}: {
  delay?: number;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const v = useRef(new Animated.Value(REDUCED_MOTION ? 1 : 0)).current;
  useEffect(() => {
    if (REDUCED_MOTION) return; // appear at full scale instantly, no pop
    const a = Animated.sequence([
      Animated.delay(delay),
      Animated.spring(v, { toValue: 1, friction: 5, tension: 140, useNativeDriver: true }),
    ]);
    a.start();
    return () => a.stop();
  }, [v, delay]);
  const scale = v.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });
  return <Animated.View style={[style, { opacity: v, transform: [{ scale }] }]}>{children}</Animated.View>;
}

/** Gentle endless bob (float). Wrap cards/mascots so nothing feels static. */
export function Float({
  amount = 4,
  duration = 2600,
  delay = 0,
  rotate = 0,
  style,
  children,
}: {
  /** Peak vertical travel in px. */
  amount?: number;
  duration?: number;
  delay?: number;
  /** Optional peak rotation in degrees (wobbles between ±rotate). */
  rotate?: number;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (REDUCED_MOTION) return; // stay still, no bobbing loop
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration, delay, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, duration, delay]);
  if (REDUCED_MOTION) return <Animated.View style={style}>{children}</Animated.View>;
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [amount, -amount] });
  const rot = v.interpolate({ inputRange: [0, 1], outputRange: [`${-rotate}deg`, `${rotate}deg`] });
  return (
    <Animated.View style={[style, { transform: rotate ? [{ translateY }, { rotate: rot }] : [{ translateY }] }]}>
      {children}
    </Animated.View>
  );
}

/** Soft endless pulse (scale 1 → peak → 1). For "look here" affordances. */
export function Pulse({
  peak = 1.06,
  duration = 900,
  enabled = true,
  style,
  children,
}: {
  peak?: number;
  duration?: number;
  enabled?: boolean;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const on = enabled && !REDUCED_MOTION;
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!on) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, duration, on]);
  const scale = v.interpolate({ inputRange: [0, 1], outputRange: [1, peak] });
  return <Animated.View style={[style, on && { transform: [{ scale }] }]}>{children}</Animated.View>;
}

/** Counts a number up to `target` (ease-out-cubic). Returns the current integer. */
export function useCountUp(target: number, duration = 650, delay = 0): number {
  const v = useRef(new Animated.Value(0)).current;
  const [n, setN] = useState(0);
  useEffect(() => {
    const id = v.addListener(({ value }) => setN(Math.round(value)));
    const a = Animated.timing(v, { toValue: target, duration, delay, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    a.start();
    return () => {
      v.removeListener(id);
      a.stop();
    };
  }, [target, duration, delay, v]);
  return n;
}

/**
 * Funky jelly press feedback. Press-in squashes the element wide-and-short
 * with a tiny tilt; release springs back with a rubbery overshoot so it
 * stretches tall for a beat before settling. `pressedScale` keeps the old
 * call-site contract: smaller value → juicier squash.
 *
 * Returns a `transform` array — spread into the pressed Animated.View's style.
 */
export function usePressBounce(pressedScale = 0.94) {
  const v = useRef(new Animated.Value(0)).current; // 0 = rest, 1 = pressed (overshoots negative on release)
  // Reduce Motion: no squash/wobble. Hooks stay unconditional (v is still
  // created) so toggling the setting live never changes the hook order; we just
  // pin the value at rest and make the press handlers no-ops.
  const onPressIn = REDUCED_MOTION
    ? () => {}
    : () => Animated.timing(v, { toValue: 1, duration: 80, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  const onPressOut = REDUCED_MOTION
    ? () => {}
    : () =>
        // Deliberately under-damped: the button visibly wobbles 2-3 times before settling.
        Animated.spring(v, { toValue: 0, stiffness: 260, damping: 4.5, mass: 1, useNativeDriver: true }).start();

  const squash = 1 - pressedScale; // e.g. 0.90 → 0.10
  const scaleX = v.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: [1 - squash * 1.1, 1, 1 + squash * 1.4],
    extrapolate: 'clamp',
  });
  const scaleY = v.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: [1 + squash * 2, 1, 1 - squash * 2.8],
    extrapolate: 'clamp',
  });
  const rotate = v.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: [`${squash * 40}deg`, '0deg', `${-squash * 40}deg`],
    extrapolate: 'clamp',
  });
  return { transform: [{ scaleX }, { scaleY }, { rotate }], onPressIn, onPressOut };
}

/**
 * Idle hop for call-to-action buttons: every couple of seconds the element
 * hops up, lands with a jelly squash-and-wobble, then rests. Wrap the button.
 */
export function IdleBounce({
  enabled = true,
  interval = 2400,
  height = 9,
  style,
  children,
}: {
  enabled?: boolean;
  /** Pause between hops (ms). */
  interval?: number;
  /** Hop height in px. */
  height?: number;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const on = enabled && !REDUCED_MOTION;
  const y = useRef(new Animated.Value(0)).current; // 0 rest → -1 airborne
  const s = useRef(new Animated.Value(0)).current; // landing squash: 0 rest → 1 squashed
  useEffect(() => {
    if (!on) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(interval),
        // crouch…
        Animated.timing(s, { toValue: 1, duration: 110, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        // …jump + release squash
        Animated.parallel([
          Animated.timing(y, { toValue: -1, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(s, { toValue: -0.6, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        ]),
        // fall…
        Animated.timing(y, { toValue: 0, duration: 170, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        // …land with a wobble
        Animated.parallel([
          Animated.timing(s, { toValue: 1, duration: 90, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        ]),
        Animated.spring(s, { toValue: 0, stiffness: 240, damping: 4, mass: 1, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [on, interval, y, s]);
  const translateY = y.interpolate({ inputRange: [-1, 0], outputRange: [-height, 0] });
  const scaleX = s.interpolate({ inputRange: [-1, 0, 1], outputRange: [0.94, 1, 1.06], extrapolate: 'clamp' });
  const scaleY = s.interpolate({ inputRange: [-1, 0, 1], outputRange: [1.08, 1, 0.88], extrapolate: 'clamp' });
  return (
    <Animated.View style={[style, on && { transform: [{ translateY }, { scaleX }, { scaleY }] }]}>
      {children}
    </Animated.View>
  );
}
