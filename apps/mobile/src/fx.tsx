import React, { useEffect, useMemo, useRef } from 'react';
import { View, Text, Animated, Easing, Dimensions, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path, Defs, RadialGradient, Stop } from 'react-native-svg';
import { FONT } from './fonts';
import { reducedMotionEnabled } from './anim';

const { width: W, height: H } = Dimensions.get('window');

/* ------------------------------------------------------------------ */
/* Rays — slowly spinning sunburst behind trophies/banners             */
/* ------------------------------------------------------------------ */

export function Rays({
  size,
  color = '#FFFFFF',
  opacity = 0.22,
  speed = 14000,
  style,
}: {
  /**
   * Diameter of the ray disc. Defaults to a value large enough that the rays
   * reach past the screen's corners (full-screen-wide fan).
   */
  size?: number;
  color?: string;
  opacity?: number;
  /** Full-rotation duration in ms. */
  speed?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const reduced = reducedMotionEnabled();
  // Cover the whole screen: the fan's radius reaches the far screen corner
  // (half the screen diagonal), so the beams run edge-to-edge. Slightly padded.
  const diameter = size ?? Math.ceil(Math.sqrt(W * W + H * H) * 1.05);
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduced) return; // keep the sunburst as a static halo, no spin
    const loop = Animated.loop(
      Animated.timing(v, { toValue: 1, duration: speed, easing: Easing.linear, useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [v, speed, reduced]);
  const rotate = v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const c = diameter / 2;
  const RAY_COUNT = 12;
  const paths = useMemo(() => {
    const out: string[] = [];
    for (let i = 0; i < RAY_COUNT; i++) {
      const a0 = (i * 2 * Math.PI) / RAY_COUNT;
      const a1 = a0 + (Math.PI / RAY_COUNT) * 0.62;
      out.push(
        `M ${c} ${c} L ${(c + c * Math.cos(a0)).toFixed(1)} ${(c + c * Math.sin(a0)).toFixed(1)} L ${(c + c * Math.cos(a1)).toFixed(1)} ${(c + c * Math.sin(a1)).toFixed(1)} Z`,
      );
    }
    return out;
  }, [c]);
  return (
    // Fill the parent and flex-center the disc, so the oversized fan is centered
    // on the parent's midpoint (the trophy) no matter the parent's own sizing.
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }, style]}
    >
      <Animated.View style={{ width: diameter, height: diameter, alignItems: 'center', justifyContent: 'center', transform: [{ rotate }] }}>
        <Svg width={diameter} height={diameter}>
          <Defs>
            {/* Bright at the center, fading to fully transparent at the ray tips
                (the screen edges), so the fan dissolves toward the edges. */}
            <RadialGradient id="rayFade" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={color} stopOpacity={opacity} />
              <Stop offset="0.45" stopColor={color} stopOpacity={opacity * 0.6} />
              <Stop offset="1" stopColor={color} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          {paths.map((d, i) => (
            <Path key={i} d={d} fill="url(#rayFade)" />
          ))}
        </Svg>
      </Animated.View>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Banner3D — chunky game-show ribbon with side flaps and a thick lip  */
/* ------------------------------------------------------------------ */

export function Banner3D({
  text,
  color,
  deep,
  textColor = '#FFFFFF',
  fontSize = 30,
  style,
}: {
  text: string;
  /** Ribbon fill. */
  color: string;
  /** Darker shade for the 3D lip + side flaps. */
  deep: string;
  textColor?: string;
  fontSize?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ alignItems: 'center' }, style]}>
      {/* folded side flaps peeking out behind the ribbon */}
      <View
        style={{
          position: 'absolute',
          left: -20,
          top: 16,
          width: 72,
          height: 46,
          backgroundColor: deep,
          borderRadius: 12,
          transform: [{ rotate: '-10deg' }],
        }}
      />
      <View
        style={{
          position: 'absolute',
          right: -20,
          top: 16,
          width: 72,
          height: 46,
          backgroundColor: deep,
          borderRadius: 12,
          transform: [{ rotate: '10deg' }],
        }}
      />
      {/* main ribbon */}
      <View
        style={{
          backgroundColor: color,
          borderRadius: 22,
          borderBottomWidth: 9,
          borderBottomColor: deep,
          paddingHorizontal: 30,
          paddingVertical: 12,
          shadowColor: deep,
          shadowOffset: { width: 0, height: 10 },
          shadowOpacity: 0.35,
          shadowRadius: 16,
          elevation: 10,
        }}
      >
        {/* gloss stripe */}
        <View
          style={{
            position: 'absolute',
            top: 5,
            left: 14,
            right: 14,
            height: 10,
            borderRadius: 6,
            backgroundColor: 'rgba(255,255,255,0.35)',
          }}
        />
        <Text
          style={{
            fontFamily: FONT.display,
            fontSize,
            color: textColor,
            letterSpacing: 1,
            textShadowColor: 'rgba(0,0,0,0.28)',
            textShadowOffset: { width: 0, height: 3 },
            textShadowRadius: 1,
          }}
        >
          {text}
        </Text>
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Burst — one-shot radial particle explosion (emoji shrapnel)         */
/* ------------------------------------------------------------------ */

export function Burst({
  items = ['✦', '✧'],
  count = 10,
  radius = 120,
  delay = 0,
  size = 22,
  style,
}: {
  items?: string[];
  count?: number;
  radius?: number;
  delay?: number;
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const parts = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        angle: (i / count) * 2 * Math.PI + (i % 2) * 0.35,
        dist: radius * (0.72 + ((i * 37) % 30) / 100),
        char: items[i % items.length]!,
        rot: ((i * 83) % 120) - 60,
      })),
    [count, radius, items],
  );
  const reduced = reducedMotionEnabled();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduced) return; // no celebratory shrapnel under Reduce Motion
    const a = Animated.sequence([
      Animated.delay(delay),
      Animated.timing(v, { toValue: 1, duration: 750, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]);
    a.start();
    return () => a.stop();
  }, [v, delay, reduced]);
  // Render nothing when motion is reduced — the burst is pure decoration.
  if (reduced) return null;
  const opacity = v.interpolate({ inputRange: [0, 0.05, 0.75, 1], outputRange: [0, 1, 1, 0] });
  return (
    <View pointerEvents="none" style={[{ position: 'absolute' }, style]}>
      {parts.map((p, i) => {
        const translateX = v.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(p.angle) * p.dist] });
        const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(p.angle) * p.dist] });
        const scale = v.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 1.2, 0.6] });
        const rotate = v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.rot}deg`] });
        return (
          <Animated.Text
            key={i}
            style={{ position: 'absolute', fontSize: size, color: '#FFC531', opacity, transform: [{ translateX }, { translateY }, { scale }, { rotate }] }}
          >
            {p.char}
          </Animated.Text>
        );
      })}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Confetti — full-screen falling candy rain                           */
/* ------------------------------------------------------------------ */

interface Piece {
  left: number;
  size: number;
  color: string;
  circle: boolean;
  delay: number;
  duration: number;
  drift: number;
  spin: number;
}

function ConfettiPiece({ p }: { p: Piece }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(
      Animated.sequence([
        Animated.delay(p.delay),
        Animated.timing(t, { toValue: 1, duration: p.duration, easing: Easing.linear, useNativeDriver: true }),
        Animated.timing(t, { toValue: 0, duration: 1, useNativeDriver: true }),
      ]),
    );
    a.start();
    return () => a.stop();
  }, [p, t]);
  const translateY = t.interpolate({ inputRange: [0, 1], outputRange: [-40, H * 0.95] });
  const translateX = t.interpolate({ inputRange: [0, 1], outputRange: [0, p.drift] });
  const rotate = t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.spin}deg`] });
  const opacity = t.interpolate({ inputRange: [0, 0.02, 0.75, 1], outputRange: [0, 1, 1, 0] });
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 0,
        left: p.left,
        width: p.size,
        height: p.size * (p.circle ? 1 : 1.6),
        borderRadius: p.circle ? p.size / 2 : 3,
        backgroundColor: p.color,
        opacity,
        transform: [{ translateY }, { translateX }, { rotate }],
      }}
    />
  );
}

export function Confetti({ colors, count = 44 }: { colors: string[]; count?: number }) {
  const pieces = useMemo<Piece[]>(
    () =>
      Array.from({ length: count }, (_, i) => ({
        left: ((i * 97) % 100) / 100 * W,
        size: 7 + ((i * 31) % 8),
        color: colors[i % colors.length]!,
        circle: i % 3 === 0,
        delay: ((i * 53) % 14) * 100,
        duration: 2600 + ((i * 71) % 20) * 120,
        drift: (((i * 43) % 100) / 100 - 0.5) * 140,
        spin: (((i * 67) % 100) / 100 - 0.5) * 900,
      })),
    [colors, count],
  );
  // Full-screen motion — suppressed entirely under Reduce Motion.
  if (reducedMotionEnabled()) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
      {pieces.map((p, i) => (
        <ConfettiPiece key={i} p={p} />
      ))}
    </View>
  );
}
