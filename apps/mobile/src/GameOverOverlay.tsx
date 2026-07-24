import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Animated, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from './Icon';
import { Doodles, SOFT } from './ui';
import { FONT } from './fonts';
import { Rays, Banner3D } from './fx';
import { Reveal, Pop, Float, usePressBounce, useCountUp } from './anim';
import type { NativeTheme } from './theme';

/** Big pressable "continue" card — glossy medallion, chunky 3D lip, jelly press. */
function OptionCard({
  main,
  deep,
  icon,
  iconFill,
  badge,
  badgeColor,
  headline,
  sub,
  disabled,
  onPress,
}: {
  main: string;
  deep: string;
  icon: string;
  iconFill?: boolean;
  badge?: string;
  badgeColor?: string;
  headline: string;
  sub: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { transform, onPressIn, onPressOut } = usePressBounce(0.9);
  return (
    <Pressable onPress={onPress} onPressIn={onPressIn} onPressOut={onPressOut} disabled={disabled} style={{ flex: 1 }}>
      <Animated.View
        style={[
          styles.optCard,
          { backgroundColor: main, borderBottomColor: deep, opacity: disabled ? 0.45 : 1, transform },
          !disabled && SOFT,
        ]}
      >
        <View style={styles.optGloss} />
        <View style={[styles.optMedal, { backgroundColor: '#FFFFFF' }]}>
          <View style={styles.optMedalGloss} />
          <Icon name={icon} size={28} color={deep} fill={iconFill} />
        </View>
        {badge ? (
          <View style={[styles.optBadge, { backgroundColor: badgeColor ?? '#FFFFFF' }]}>
            <Text style={{ color: '#FFFFFF', fontFamily: FONT.bodyBlack, fontSize: 12 }}>{badge}</Text>
          </View>
        ) : (
          <Text style={{ color: '#FFFFFF', fontFamily: FONT.display, fontSize: 20, marginTop: 8 }}>{headline}</Text>
        )}
        <Text style={{ color: '#FFFFFF', fontFamily: FONT.bodyBlack, fontSize: 13, marginTop: 4, opacity: 0.95 }}>{sub}</Text>
      </Animated.View>
    </Pressable>
  );
}

/** Chunky 3D pill (Retry / Quit) with jelly press. */
function PillBtn({ main, deep, icon, label, onPress }: { main: string; deep: string; icon: string; label: string; onPress: () => void }) {
  const { transform, onPressIn, onPressOut } = usePressBounce(0.88);
  return (
    <Pressable onPress={onPress} onPressIn={onPressIn} onPressOut={onPressOut} style={{ flex: 1 }}>
      <Animated.View style={[styles.pillBtn, { backgroundColor: main, borderBottomColor: deep, transform }, SOFT]}>
        <Icon name={icon} size={19} color="#FFFFFF" />
        <Text style={{ color: '#FFFFFF', fontFamily: FONT.display, fontSize: 16 }}>{label}</Text>
      </Animated.View>
    </Pressable>
  );
}

interface Props {
  theme: NativeTheme;
  mistakes: number;
  coins: number;
  cost: number;
  onCoins: () => void;
  onAd: () => void;
  onRetry: () => void;
  onQuit: () => void;
  playSound: (k: string) => void;
  onHaptic?: () => void;
}

/** When the reveal choreography finishes (last button revealed: 1800ms delay + 550ms). */
const ANIM_DONE_MS = 2400;

export function GameOverScreen({ theme, mistakes, coins, cost, onCoins, onAd, onRetry, onQuit, playSound, onHaptic }: Props) {
  const insets = useSafeAreaInsets();
  const banner = useRef(new Animated.Value(0)).current;
  const heart = useRef(new Animated.Value(0)).current;
  const balance = useCountUp(coins, 1000, 1400);

  // Ignore all touches until the entrance choreography settles, so a stray tap
  // during the reveal can't fire an action (retry/quit/continue).
  const [animDone, setAnimDone] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setAnimDone(true), ANIM_DONE_MS);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    playSound('defeat');
    onHaptic?.();
    Animated.sequence([
      Animated.delay(150),
      Animated.spring(heart, { toValue: 1, stiffness: 150, damping: 7, mass: 1, useNativeDriver: true }),
    ]).start();
    Animated.sequence([
      Animated.delay(320),
      Animated.spring(banner, { toValue: 1, stiffness: 120, damping: 8, mass: 1, useNativeDriver: true }),
    ]).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const bannerY = banner.interpolate({ inputRange: [0, 1], outputRange: [-240, 0] });
  const bannerRot = banner.interpolate({ inputRange: [0, 1], outputRange: ['6deg', '0deg'] });
  const heartScale = heart.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });

  return (
    <View style={[styles.root, { backgroundColor: theme.bg }]}>
      <Doodles theme={theme} animate={false} />

      {/* Touches are ignored until the entrance animation completes. Single
          fit-to-screen column (no scroll): content is grouped at the top and a
          flex:1 spacer at the bottom absorbs leftover space; top pad clears the
          notch. */}
      <View style={[styles.content, { paddingTop: 24 + insets.top }]} pointerEvents={animDone ? 'auto' : 'none'}>
        {/* Broken heart on a full-screen-wide coral sunburst (fades center→edges).
            width:100% so the absolutely-positioned rays center on the screen. */}
        <View style={{ width: '100%', alignItems: 'center', justifyContent: 'center', height: 150 }}>
          <Rays color={theme.coral} opacity={0.2} speed={20000} style={{ position: 'absolute' }} />
          <Animated.View style={{ transform: [{ scale: heartScale }] }}>
            <Float amount={3} rotate={5} duration={1600}>
              <Icon name="heartCrack" size={70} color={theme.coral} />
            </Float>
          </Animated.View>
        </View>

        {/* 3D ribbon banner */}
        <Animated.View style={{ transform: [{ translateY: bannerY }, { rotate: bannerRot }] }}>
          <Float amount={2} rotate={1} duration={2800}>
            <Banner3D text="GAME OVER" color={theme.coral} deep={theme.coralDeep} fontSize={32} />
          </Float>
        </Animated.View>

        <Reveal delay={700}>
          <Text style={{ color: theme.muted, fontSize: 15, marginTop: 16, fontFamily: FONT.bodyBold, textAlign: 'center' }}>
            Out of lives — you made {mistakes} mistakes
          </Text>
        </Reveal>

        <Reveal delay={900} duration={550} style={{ width: '100%' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 22, marginBottom: 16 }}>
            <View style={{ flex: 1, height: 2, borderRadius: 1, backgroundColor: theme.gridLine }} />
            <Text style={{ color: theme.accent, fontFamily: FONT.display, fontSize: 19 }}>Continue?</Text>
            <View style={{ flex: 1, height: 2, borderRadius: 1, backgroundColor: theme.gridLine }} />
          </View>
        </Reveal>

        <View style={styles.optRow}>
          <Pop delay={1100} style={{ flex: 1 }}>
            <OptionCard
              main={theme.primary}
              deep={theme.primaryDeep}
              icon="coins"
              headline={`${cost}`}
              sub="USE COINS"
              disabled={coins < cost}
              onPress={onCoins}
            />
          </Pop>

          <View style={[styles.orBubble, { backgroundColor: theme.card }, SOFT]}>
            <Text style={{ color: theme.muted, fontSize: 12, fontFamily: FONT.bodyBlack }}>OR</Text>
          </View>

          <Pop delay={1300} style={{ flex: 1 }}>
            <OptionCard
              main={theme.lime}
              deep={theme.limeDeep}
              icon="video"
              iconFill
              badge="FREE"
              badgeColor={theme.limeDeep}
              headline=""
              sub="WATCH AD"
              onPress={onAd}
            />
          </Pop>
        </View>

        <Reveal delay={1500} duration={550}>
          <View style={[styles.balanceChip, { backgroundColor: theme.card }, SOFT]}>
            <Icon name="coins" size={15} color={theme.gold} />
            <Text style={{ color: theme.ink, fontSize: 14, fontFamily: FONT.bodyBlack }}>{balance}</Text>
            <Text style={{ color: theme.muted, fontSize: 13, fontFamily: FONT.bodyBold }}>balance</Text>
          </View>
        </Reveal>

        <Reveal delay={1800} duration={550} style={{ width: '100%', marginTop: 28 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
            <PillBtn main={theme.coral} deep={theme.coralDeep} icon="home" label="Quit" onPress={onQuit} />
            <PillBtn main={theme.sky} deep={theme.skyDeep} icon="retry" label="Retry" onPress={onRetry} />
          </View>
        </Reveal>

        {/* Free space sits at the BOTTOM (content stays grouped at the top). */}
        <View style={{ flex: 1 }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 70,
    paddingBottom: 8,
  },
  // Explicit row height so the cards can't collapse the flex row (which was
  // letting the balance chip float up over the cards).
  optRow: { flexDirection: 'row', alignItems: 'center', gap: 12, width: '100%', height: 156 },
  optCard: { alignSelf: 'stretch', height: 156, borderRadius: 28, borderBottomWidth: 6, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, overflow: 'hidden' },
  optGloss: { position: 'absolute', top: 8, left: 16, right: 16, height: 14, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.28)' },
  optMedal: { width: 54, height: 54, borderRadius: 999, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  optMedalGloss: { position: 'absolute', top: 5, left: 10, right: 10, height: 10, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.55)' },
  optBadge: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 3, marginTop: 8 },
  orBubble: { width: 38, height: 38, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  balanceChip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7, marginTop: 18 },
  pillBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 999, borderBottomWidth: 5, paddingVertical: 13, paddingHorizontal: 24 },
});
