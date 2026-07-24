import React, { useMemo } from 'react';
import { View, Text, Pressable, StyleSheet, Animated, Dimensions, type StyleProp, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import Svg, { Circle, Path } from 'react-native-svg';
import { useApp, type Nav } from './ctx';
import { getSoundManager, toAudioSettings } from './audio';
import type { NativeTheme } from './theme';
import { FONT } from './fonts';
import { Float, usePressBounce } from './anim';
import { Icon } from './Icon';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');

/**
 * Soft ambient "floating card" shadow — warm and diffuse, never harsh.
 * (Name kept from the old bevel style so existing call sites still work.)
 */
export const RAISED = {
  shadowColor: '#9C7B3F',
  shadowOffset: { width: 0, height: 10 },
  shadowOpacity: 0.16,
  shadowRadius: 18,
  elevation: 7,
} as const;

/** Smaller ambient shadow for pills and little chips. */
export const SOFT = {
  shadowColor: '#9C7B3F',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.14,
  shadowRadius: 8,
  elevation: 4,
} as const;

function Ring({
  size,
  r,
  stroke,
  circ,
  v,
  color,
  track,
}: {
  size: number;
  r: number;
  stroke: number;
  circ: number;
  v: number;
  color: string;
  track: string;
}) {
  const c = size / 2;
  return (
    <Svg width={size} height={size}>
      <Circle cx={c} cy={c} r={r} fill="none" stroke={track} strokeWidth={stroke} />
      <Circle
        cx={c}
        cy={c}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={stroke}
        strokeDasharray={circ}
        strokeDashoffset={circ * (1 - v)}
        strokeLinecap="round"
        transform={`rotate(-90 ${c} ${c})`}
      />
    </Svg>
  );
}

/** Soft click + light haptic for any tappable UI element. */
export function useUiFeedback() {
  const { profile } = useApp();
  return () => {
    getSoundManager(toAudioSettings(profile.settings)).play('uiTap');
    if (profile.settings.hapticsEnabled) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };
}

export function Pill({ theme, children, style }: { theme: NativeTheme; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.pill, { backgroundColor: theme.card }, SOFT, style]}>
      {typeof children === 'string' || typeof children === 'number' ? (
        <Text style={{ color: theme.ink, fontFamily: FONT.bodyHeavy, fontSize: 14 }}>{children}</Text>
      ) : (
        children
      )}
    </View>
  );
}

type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'mint' | 'sky' | 'coral' | 'lavender' | 'lime';

/** Fill / bottom-lip / label colors per variant. */
function btnColors(theme: NativeTheme, variant: BtnVariant): { bg: string; lip: string; label: string } {
  switch (variant) {
    case 'primary':
      return { bg: theme.primary, lip: theme.primaryDeep, label: theme.onAccent };
    case 'mint':
      return { bg: theme.mint, lip: theme.mintDeep, label: '#FFFFFF' };
    case 'sky':
      return { bg: theme.sky, lip: theme.skyDeep, label: '#FFFFFF' };
    case 'coral':
    case 'danger':
      return { bg: theme.coral, lip: theme.coralDeep, label: '#FFFFFF' };
    case 'lavender':
      return { bg: theme.lavender, lip: theme.lavenderDeep, label: '#FFFFFF' };
    case 'lime':
      return { bg: theme.lime, lip: theme.limeDeep, label: '#FFFFFF' };
    case 'ghost':
      return { bg: 'transparent', lip: 'transparent', label: theme.muted };
    case 'secondary':
    default:
      return { bg: theme.card, lip: theme.gridLine, label: theme.ink };
  }
}

/**
 * Chunky candy button — big capsule, colored fill, darker bottom "lip",
 * springy squash on press.
 */
export function Btn({
  theme,
  children,
  onPress,
  disabled,
  variant = 'secondary',
  raised = true,
  icon,
  small,
}: {
  theme: NativeTheme;
  children: React.ReactNode;
  onPress: () => void;
  disabled?: boolean;
  variant?: BtnVariant;
  /** Soft drop shadow under the button (default on; ghost never has one). */
  raised?: boolean;
  /** Optional leading icon (name from the Icon set). */
  icon?: string;
  /** Compact height for inline placements. */
  small?: boolean;
}) {
  const feedback = useUiFeedback();
  const { transform, onPressIn, onPressOut } = usePressBounce(0.9);
  const { bg, lip, label } = btnColors(theme, variant);
  const ghost = variant === 'ghost';
  return (
    <Pressable
      onPress={() => {
        feedback();
        onPress();
      }}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      disabled={disabled}
    >
      <Animated.View
        style={[
          styles.btn,
          small && styles.btnSmall,
          {
            backgroundColor: bg,
            borderBottomWidth: ghost ? 0 : 5,
            borderBottomColor: lip,
            opacity: disabled ? 0.45 : 1,
            transform,
          },
          raised && !ghost && SOFT,
        ]}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          {icon ? <Icon name={icon} size={small ? 16 : 19} color={label} fill={icon === 'play'} /> : null}
          <Text style={{ color: label, fontFamily: FONT.display, fontSize: small ? 15 : 17, letterSpacing: 0.4 }}>
            {children}
          </Text>
        </View>
      </Animated.View>
    </Pressable>
  );
}

/** Icon-only circular back button (left arrow) used in screen headers. */
export function BackButton({ theme, onPress }: { theme: NativeTheme; onPress: () => void }) {
  const feedback = useUiFeedback();
  const { transform, onPressIn, onPressOut } = usePressBounce(0.88);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Go back"
      onPress={() => {
        feedback();
        onPress();
      }}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
    >
      <Animated.View style={[styles.backButton, { backgroundColor: theme.card }, { transform }, SOFT]}>
        <Icon name="back" size={22} color={theme.ink} />
      </Animated.View>
    </Pressable>
  );
}

export function Card({
  theme,
  children,
  onPress,
  style,
  raised = true,
}: {
  theme: NativeTheme;
  children: React.ReactNode;
  onPress?: () => void;
  style?: object;
  /** Soft floating-card shadow. Default on. */
  raised?: boolean;
}) {
  const feedback = useUiFeedback();
  const { transform, onPressIn, onPressOut } = usePressBounce(0.97);
  const inner = (
    <View style={[styles.card, { backgroundColor: theme.card }, raised && RAISED, style]}>{children}</View>
  );
  return onPress ? (
    <Pressable
      onPress={() => {
        feedback();
        onPress();
      }}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
    >
      <Animated.View style={{ transform }}>{inner}</Animated.View>
    </Pressable>
  ) : inner;
}

export function Stars({ value, theme, size = 14 }: { value: number; theme: NativeTheme; size?: number }) {
  return (
    <Text style={{ fontSize: size, letterSpacing: 2 }}>
      <Text style={{ color: theme.gold }}>{'★'.repeat(value)}</Text>
      <Text style={{ color: theme.gridLine }}>{'★'.repeat(Math.max(0, 3 - value))}</Text>
    </Text>
  );
}

/* ------------------------------------------------------------------ */
/* Bottom navigation — floating white capsule, per-tab candy colors    */
/* ------------------------------------------------------------------ */

const NAV: Array<{ label: string; icon: string; nav: Nav; tint: (t: NativeTheme) => { deep: string; pale: string } }> = [
  { label: 'Play', icon: 'puzzle', nav: { screen: 'home' }, tint: (t) => ({ deep: t.accent, pale: t.primaryPale }) },
  { label: 'Awards', icon: 'awards', nav: { screen: 'achievements' }, tint: (t) => ({ deep: t.lavenderDeep, pale: t.lavenderPale }) },
  { label: 'Store', icon: 'store', nav: { screen: 'themes' }, tint: (t) => ({ deep: t.mintDeep, pale: t.mintPale }) },
  { label: 'Settings', icon: 'settings', nav: { screen: 'settings' }, tint: (t) => ({ deep: t.skyDeep, pale: t.skyPale }) },
];

function NavItem({
  item,
  active,
  onPress,
}: {
  item: (typeof NAV)[number];
  active: boolean;
  onPress: () => void;
}) {
  const { theme } = useApp();
  const { transform, onPressIn, onPressOut } = usePressBounce(0.82);
  const { deep, pale } = item.tint(theme);
  return (
    <Pressable
      style={styles.navitem}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={item.label}
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
    >
      <Animated.View style={[styles.navPill, active && { backgroundColor: pale }, { transform }]}>
        <Icon name={item.icon} size={22} color={active ? deep : theme.muted} />
        <Text
          style={{
            fontSize: 11,
            marginTop: 2,
            color: active ? deep : theme.muted,
            fontFamily: active ? FONT.bodyBlack : FONT.bodyBold,
          }}
        >
          {item.label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

export function BottomNav() {
  const { theme, nav, go, insets } = useApp();
  const feedback = useUiFeedback();
  const isActive = (n: Nav) =>
    n.screen === 'home'
      ? nav.screen === 'home' || nav.screen === 'difficulty' || nav.screen === 'levels' || nav.screen === 'game'
      : nav.screen === n.screen;
  // Lift the floating pill clear of the system gesture bar / home indicator.
  const bottom = 18 + insets.bottom;
  return (
    <View style={[styles.bottomnav, { bottom, backgroundColor: theme.navBg, shadowColor: theme.shadow }]}>
      {NAV.map((n) => (
        <NavItem key={n.label} item={n} active={isActive(n.nav)} onPress={() => { feedback(); go(n.nav); }} />
      ))}
    </View>
  );
}

/**
 * Total vertical space the floating bottom nav occupies from the screen bottom,
 * given the device's bottom inset — so scroll views can reserve room for it.
 * Pill height (~66) + its bottom offset (18) + the gesture-bar inset.
 */
export const BOTTOM_NAV_CLEARANCE = (bottomInset: number) => 66 + 18 + bottomInset;

export function fmtTime(s: number): string {
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
}

/** Circular progress ring (mirrors web ProgressRing). */
export function ProgressRing({
  value,
  size = 46,
  stroke = 4,
  color,
  track,
  children,
}: {
  value: number;
  size?: number;
  stroke?: number;
  color: string;
  track: string;
  children?: React.ReactNode;
}) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute' }}>
        <Ring size={size} r={r} stroke={stroke} circ={circ} v={v} color={color} track={track} />
      </View>
      {children}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Playful decorations                                                 */
/* ------------------------------------------------------------------ */

/** 4-point sparkle (twinkly star). */
export function Sparkle({ size = 16, color = '#FFC531', style }: { size?: number; color?: string; style?: StyleProp<ViewStyle> }) {
  const s = size;
  const c = s / 2;
  const w = s * 0.16; // waist half-width
  const d = `M ${c} 0 C ${c + w} ${c - w} ${c + w} ${c - w} ${s} ${c} C ${c + w} ${c + w} ${c + w} ${c + w} ${c} ${s} C ${c - w} ${c + w} ${c - w} ${c + w} 0 ${c} C ${c - w} ${c - w} ${c - w} ${c - w} ${c} 0 Z`;
  return (
    <View pointerEvents="none" style={style}>
      <Svg width={s} height={s}>
        <Path d={d} fill={color} />
      </Svg>
    </View>
  );
}

/** Soft organic blob (SVG squircle-ish path scaled to `size`). */
export function Blob({ size = 120, color, style }: { size?: number; color: string; style?: StyleProp<ViewStyle> }) {
  const k = size / 100;
  const d = `M ${52 * k} ${3 * k} C ${78 * k} ${1 * k} ${99 * k} ${22 * k} ${97 * k} ${48 * k} C ${95 * k} ${74 * k} ${76 * k} ${98 * k} ${49 * k} ${97 * k} C ${23 * k} ${96 * k} ${2 * k} ${77 * k} ${3 * k} ${50 * k} C ${4 * k} ${25 * k} ${27 * k} ${5 * k} ${52 * k} ${3 * k} Z`;
  return (
    <View pointerEvents="none" style={style}>
      <Svg width={size} height={size}>
        <Path d={d} fill={color} />
      </Svg>
    </View>
  );
}

/**
 * Living background: big pale blobs, floating dots and sparkles.
 * Absolutely fills its parent; never intercepts touches.
 */
export function Doodles({ theme, animate = true }: { theme: NativeTheme; animate?: boolean }) {
  const dots = useMemo(
    () =>
      Array.from({ length: 10 }, (_, i) => ({
        left: ((i * 97) % 100) / 100 * (SCREEN_W - 12),
        top: 60 + (((i * 61) % 100) / 100) * (SCREEN_H - 200),
        size: 4 + (i % 3) * 2,
        color: [theme.mint, theme.coral, theme.sky, theme.primary, theme.lavender][i % 5]!,
      })),
    [theme],
  );
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Float amount={animate ? 7 : 0} duration={5200} rotate={animate ? 6 : 0} style={{ position: 'absolute', top: -40, right: -60, opacity: 0.5 }}>
        <Blob size={190} color={theme.primaryPale} />
      </Float>
      <Float amount={animate ? 6 : 0} duration={6400} delay={600} rotate={animate ? -5 : 0} style={{ position: 'absolute', top: SCREEN_H * 0.34, left: -70, opacity: 0.45 }}>
        <Blob size={170} color={theme.mintPale} />
      </Float>
      <Float amount={animate ? 5 : 0} duration={5800} delay={1100} rotate={animate ? 4 : 0} style={{ position: 'absolute', bottom: 60, right: -50, opacity: 0.4 }}>
        <Blob size={150} color={theme.lavenderPale} />
      </Float>
      {dots.map((d, i) => (
        <Float key={i} amount={animate ? 3 + (i % 3) : 0} duration={3000 + i * 340} delay={i * 150} style={{ position: 'absolute', left: d.left, top: d.top, opacity: 0.35 }}>
          <View style={{ width: d.size, height: d.size, borderRadius: d.size / 2, backgroundColor: d.color }} />
        </Float>
      ))}
      <Float amount={animate ? 4 : 0} duration={3600} style={{ position: 'absolute', top: SCREEN_H * 0.2, left: 26, opacity: 0.7 }}>
        <Sparkle size={14} color={theme.primary} />
      </Float>
      <Float amount={animate ? 4 : 0} duration={4300} delay={700} style={{ position: 'absolute', top: SCREEN_H * 0.55, right: 30, opacity: 0.6 }}>
        <Sparkle size={11} color={theme.coral} />
      </Float>
      <Float amount={animate ? 4 : 0} duration={4900} delay={300} style={{ position: 'absolute', bottom: SCREEN_H * 0.18, left: 44, opacity: 0.55 }}>
        <Sparkle size={12} color={theme.sky} />
      </Float>
    </View>
  );
}

/**
 * A word rendered as premium board-game letter tiles — rounded squares with
 * soft shadows, alternating candy colors and a playful rotation per tile.
 */
export function TileWord({
  word,
  theme,
  size = 40,
  gap = 5,
  animate = false,
}: {
  word: string;
  theme: NativeTheme;
  size?: number;
  gap?: number;
  /** Letters dance: each tile bobs and sways in a staggered wave. */
  animate?: boolean;
}) {
  // white · mint · white · coral · white · sky · …
  const tints = [null, theme.mint, null, theme.coral, null, theme.sky, null, theme.lavender];
  const rots = [-6, 4, -3, 6, -5, 3, -4, 5];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      {word.split('').map((ch, i) => {
        const tint = tints[i % tints.length];
        const tile = (
          <View
            key={animate ? undefined : i}
            style={[
              {
                width: size,
                height: size,
                marginLeft: i === 0 ? 0 : gap,
                borderRadius: size * 0.3,
                backgroundColor: tint ?? '#FFFFFF',
                alignItems: 'center',
                justifyContent: 'center',
                transform: [{ rotate: `${rots[i % rots.length]}deg` }, { translateY: i % 2 ? 3 : -2 }],
              },
              SOFT,
            ]}
          >
            {/* gloss highlight */}
            <View
              style={{
                position: 'absolute',
                top: size * 0.08,
                left: size * 0.12,
                right: size * 0.12,
                height: size * 0.22,
                borderRadius: size * 0.14,
                backgroundColor: 'rgba(255,255,255,0.35)',
              }}
            />
            <Text style={{ fontFamily: FONT.display, fontSize: size * 0.5, color: tint ? '#FFFFFF' : theme.ink }}>
              {ch.toUpperCase()}
            </Text>
          </View>
        );
        // Staggered per-letter wave: slightly different speed + phase per tile
        // so the word ripples like a marquee of dancing game pieces.
        return animate ? (
          <Float key={i} amount={4} rotate={2.5} duration={1400 + i * 90} delay={i * 130}>
            {tile}
          </Float>
        ) : (
          tile
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { borderRadius: 999, paddingVertical: 8, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center' },
  backButton: { width: 44, height: 44, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  btn: { borderRadius: 22, paddingVertical: 14, paddingHorizontal: 18, alignItems: 'center', width: '100%' },
  btnSmall: { paddingVertical: 10, borderRadius: 18 },
  card: { borderRadius: 24, padding: 18, marginTop: 12 },
  bottomnav: {
    position: 'absolute',
    left: 16,
    right: 16,
    // `bottom` is set inline (18 + safe-area bottom inset) in BottomNav.
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: 999,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.22,
    shadowRadius: 20,
    elevation: 12,
  },
  // Equal-flex cells so every tab (and its active pill) occupies the same width.
  navitem: { flex: 1, alignItems: 'center' },
  navPill: {
    width: '92%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    borderRadius: 20,
    // Force Android to clip the active background to the rounded shape.
    overflow: 'hidden',
  },
});
