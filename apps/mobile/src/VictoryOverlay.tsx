import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Animated, Easing, Dimensions, TouchableOpacity, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Defs, LinearGradient, Stop } from 'react-native-svg';
import { Icon } from './Icon';
import { Doodles, RAISED, SOFT } from './ui';
import { FONT } from './fonts';
import { Rays, Banner3D, Burst, Confetti } from './fx';
import { Float, Reveal, Pop, IdleBounce, useCountUp } from './anim';
import type { NativeTheme } from './theme';

const DARK_ON_GOLD = '#5A3E00'; // readable dark text on a gold fill
const { width: W, height: H } = Dimensions.get('window');
// Short-screen compaction: on smaller phones the full celebration would be too
// tall to fit without scrolling, so heights/margins shrink to keep it one screen.
const COMPACT = H < 760;

interface Props {
  theme: NativeTheme;
  stars: number;
  score: number;
  xp: number;
  timeText: string;
  mistakes: number;
  hintsUsed: number;
  timeSeconds: number;
  parSeconds: number;
  /** Difficulty id ('easy'…'master') or 'daily'. */
  mode: string;
  coinGain: number;
  nextLabel: string;
  isDaily: boolean;
  adClaimed: boolean;
  onNext: () => void;
  onHome: () => void;
  onReplay: () => void;
  onWatchAd: () => void;
  playSound: (k: string) => void;
  onStarHaptic?: () => void;
}

/** When the entrance choreography has finished (buttons revealed). */
const ANIM_DONE_MS = 3400;
/** Seconds after the animation before auto-advancing to the next level. */
const AUTO_NEXT_S = 5;

/* ---------------- Merit badges (flawless / clean / speed …) ---------------- */

const HARD_MODES = ['hard', 'expert', 'master'];

interface Merit {
  icon: string;
  label: string;
  tint: (t: NativeTheme) => { bg: string; fg: string };
}

/**
 * Run-quality badges, in the tradition of casual-game merit emblems:
 * - 👑 ROYAL FLAWLESS — hard+ difficulty, no mistakes, no hints (the crown run)
 * - 💎 FLAWLESS — no mistakes, no hints
 * - ✨ CLEAN SOLVE — no mistakes (but hints used)
 * - 🧠 NO HINTS — brain-only (but some mistakes)
 * - ⚡ SPEED STAR — finished in under half the par time
 */
function earnedMerits(p: { mistakes: number; hintsUsed: number; timeSeconds: number; parSeconds: number; mode: string }): Merit[] {
  const out: Merit[] = [];
  const flawless = p.mistakes === 0 && p.hintsUsed === 0;
  if (flawless && HARD_MODES.includes(p.mode)) {
    out.push({ icon: 'crown', label: 'ROYAL FLAWLESS', tint: (t) => ({ bg: t.lavenderPale, fg: t.lavenderDeep }) });
  } else if (flawless) {
    out.push({ icon: 'gem', label: 'FLAWLESS', tint: (t) => ({ bg: t.skyPale, fg: t.skyDeep }) });
  } else if (p.mistakes === 0) {
    out.push({ icon: 'sparkles', label: 'CLEAN SOLVE', tint: (t) => ({ bg: t.mintPale, fg: t.mintDeep }) });
  } else if (p.hintsUsed === 0) {
    out.push({ icon: 'brain', label: 'NO HINTS', tint: (t) => ({ bg: t.limePale, fg: t.limeDeep }) });
  }
  if (p.timeSeconds <= p.parSeconds / 2) {
    out.push({ icon: 'zap', label: 'SPEED STAR', tint: (t) => ({ bg: t.primaryPale, fg: t.accent }) });
  }
  return out;
}

function MeritBadge({ merit, theme, index }: { merit: Merit; theme: NativeTheme; index: number }) {
  const { bg, fg } = merit.tint(theme);
  const tilt = index % 2 === 0 ? -3 : 3;
  return (
    <Pop delay={2000 + index * 220}>
      <View style={[styles.merit, { backgroundColor: bg, borderColor: fg, transform: [{ rotate: `${tilt}deg` }] }, SOFT]}>
        <Icon name={merit.icon} size={15} color={fg} />
        <Text style={{ color: fg, fontFamily: FONT.bodyBlack, fontSize: 12, letterSpacing: 0.6 }}>{merit.label}</Text>
      </View>
    </Pop>
  );
}

/* ---------------- 5-point SVG gem star ---------------- */
function starPath(cx: number, cy: number, outerR: number, innerR: number, points = 5): string {
  const pts: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (Math.PI / points) * i - Math.PI / 2;
    pts.push(`${(cx + r * Math.cos(angle)).toFixed(2)} ${(cy + r * Math.sin(angle)).toFixed(2)}`);
  }
  return 'M ' + pts.join(' L ') + ' Z';
}

function SvgStar({ index, earned, onLand }: { index: number; earned: boolean; onLand: (i: number) => void }) {
  const size = COMPACT ? (index === 1 ? 66 : 52) : index === 1 ? 84 : 66;
  const scale = useRef(new Animated.Value(0)).current;
  const flipY = useRef(new Animated.Value(0)).current;
  const rotate = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(1)).current;
  const [landed, setLanded] = useState(false);

  useEffect(() => {
    const delay = 900 + index * 320;
    const anim = Animated.sequence([
      Animated.delay(delay),
      Animated.parallel([
        Animated.spring(scale, { toValue: 1, friction: 5, tension: 60, useNativeDriver: true }),
        Animated.timing(flipY, { toValue: 1, duration: 850, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.timing(rotate, { toValue: 1, duration: 950, easing: Easing.out(Easing.back(1.4)), useNativeDriver: true }),
      ]),
    ]);
    anim.start(() => {
      if (earned) {
        setLanded(true);
        onLand(index);
        Animated.timing(glow, { toValue: 1, duration: 850, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
        Animated.loop(
          Animated.sequence([
            Animated.timing(pulse, { toValue: 1.09, duration: 1300, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
            Animated.timing(pulse, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
          ]),
        ).start();
      }
    });
    return () => anim.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rotateY = flipY.interpolate({ inputRange: [0, 1], outputRange: ['90deg', '0deg'] });
  const rotateZ = rotate.interpolate({ inputRange: [0, 1], outputRange: ['-160deg', '0deg'] });
  const glowScale = glow.interpolate({ inputRange: [0, 1], outputRange: [0.6, 2.1] });
  const glowOp = glow.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] });

  const cx = size / 2;
  const cy = size / 2;
  const outerR = size * 0.46;
  const innerR = outerR * 0.42;
  const mainPath = starPath(cx, cy, outerR, innerR);
  const highlightPath = starPath(cx, cy * 0.85, outerR * 0.5, innerR * 0.5);

  const colorA = earned ? '#fff7b0' : '#E4DCC8';
  const colorB = earned ? '#ffd84d' : '#CDC4AC';
  const colorC = earned ? '#d8a020' : '#AFa58C';
  const colorD = earned ? '#7a5810' : '#8F866F';
  const gid = `star-${index}-${earned ? 'e' : 'u'}`;

  return (
    <View style={{ width: size + 14, height: size + 18, alignItems: 'center', justifyContent: 'center', marginTop: index === 1 ? -18 : 0 }}>
      {earned && (
        <Animated.View
          pointerEvents="none"
          style={{ position: 'absolute', width: size, height: size, borderRadius: size / 2, backgroundColor: '#ffd84d', opacity: glowOp, transform: [{ scale: glowScale }] }}
        />
      )}
      {landed && <Burst items={['✦', '✧']} count={6} radius={size * 0.9} size={15} />}
      <Animated.View style={{ transform: [{ perspective: 600 }, { scale: Animated.multiply(scale, pulse) }, { rotateY }, { rotateZ }] }}>
        <Svg width={size} height={size}>
          <Defs>
            <LinearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colorA} />
              <Stop offset="0.5" stopColor={colorB} />
              <Stop offset="1" stopColor={colorC} />
            </LinearGradient>
          </Defs>
          <Path d={mainPath} fill={`url(#${gid})`} stroke={colorD} strokeWidth={size * 0.04} strokeLinejoin="round" />
          <Path d={highlightPath} fill={colorA} opacity={0.5} />
        </Svg>
      </Animated.View>
    </View>
  );
}

/* ---------------- Victory screen ---------------- */
export function VictoryScreen({
  theme,
  stars,
  score,
  xp,
  timeText,
  mistakes,
  hintsUsed,
  timeSeconds,
  parSeconds,
  mode,
  nextLabel,
  isDaily,
  adClaimed,
  onNext,
  onHome,
  onReplay,
  onWatchAd,
  playSound,
  onStarHaptic,
}: Props) {
  const insets = useSafeAreaInsets();
  // Banner slams down from above with an over-rotated wobble.
  const banner = useRef(new Animated.Value(0)).current;
  // Trophy pops after the banner.
  const trophy = useRef(new Animated.Value(0)).current;
  const [trophyLanded, setTrophyLanded] = useState(false);
  const display = useCountUp(score, 1100, 2200);

  // Ignore all touches until the entrance choreography settles, so the player
  // can't accidentally trigger a button mid-animation.
  const [animDone, setAnimDone] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setAnimDone(true), ANIM_DONE_MS);
    return () => clearTimeout(t);
  }, []);

  // Auto-advance: once the celebration settles, wait AUTO_NEXT_S then move on.
  // A progress bar along the bottom of the Next button fills over that window
  // (no textual countdown). Any button press cancels it — the player took over.
  const autoProgress = useRef(new Animated.Value(0)).current;
  const autoCancelled = useRef(false);
  useEffect(() => {
    if (isDaily) return;
    const show = setTimeout(() => {
      if (autoCancelled.current) return;
      Animated.timing(autoProgress, {
        toValue: 1,
        duration: AUTO_NEXT_S * 1000,
        easing: Easing.linear,
        useNativeDriver: false, // animating width
      }).start();
    }, ANIM_DONE_MS);
    const nav = setTimeout(() => {
      if (!autoCancelled.current) onNext();
    }, ANIM_DONE_MS + AUTO_NEXT_S * 1000);
    return () => {
      clearTimeout(show);
      clearTimeout(nav);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const takeOver = (action: () => void) => () => {
    autoCancelled.current = true;
    autoProgress.stopAnimation();
    action();
  };

  useEffect(() => {
    playSound('victory');
    Animated.sequence([
      Animated.delay(120),
      Animated.spring(banner, { toValue: 1, stiffness: 130, damping: 9, mass: 1, useNativeDriver: true }),
    ]).start();
    const trophyA = Animated.sequence([
      Animated.delay(420),
      Animated.spring(trophy, { toValue: 1, stiffness: 160, damping: 7, mass: 0.9, useNativeDriver: true }),
    ]);
    trophyA.start(() => setTrophyLanded(true));
    const whoosh = setTimeout(() => playSound('undo'), 380);
    const coin = setTimeout(() => playSound('coin'), 2250);
    return () => {
      clearTimeout(whoosh);
      clearTimeout(coin);
      trophyA.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const bannerY = banner.interpolate({ inputRange: [0, 1], outputRange: [-260, 0] });
  const bannerRot = banner.interpolate({ inputRange: [0, 1], outputRange: ['-7deg', '0deg'] });
  const trophyScale = trophy.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });

  const ratingLabel = stars >= 3 ? 'PERFECT!' : stars === 2 ? 'GREAT!' : 'NICE ONE!';
  const merits = earnedMerits({ mistakes, hintsUsed, timeSeconds, parSeconds, mode });

  return (
    <View style={[styles.root, { backgroundColor: theme.bg }]}>
      <Doodles theme={theme} />
      <Confetti colors={[theme.primary, theme.mint, theme.coral, theme.sky, theme.lavender, theme.lime]} />

      {/* Touches are ignored until the entrance animation completes. Single
          fit-to-screen column (no scroll): content is grouped at the top and a
          flex:1 spacer at the bottom absorbs leftover space; top pad clears the
          notch. */}
      <View style={[styles.content, { paddingTop: 24 + insets.top }]} pointerEvents={animDone ? 'auto' : 'none'}>
        {/* Trophy on a full-screen-wide spinning sunburst (fades center→edges).
            width:100% so the absolutely-positioned rays center on the screen. */}
        <View style={{ width: '100%', alignItems: 'center', justifyContent: 'center', height: COMPACT ? 112 : 132 }}>
          <Rays color={theme.gold} opacity={0.28} style={{ position: 'absolute' }} />
          <Animated.View style={{ transform: [{ scale: trophyScale }] }}>
            <Float amount={4} rotate={3} duration={2200}>
              <View style={[styles.trophy, { backgroundColor: theme.gold, borderColor: '#FFFFFF' }, RAISED]}>
                <View style={styles.trophyGloss} />
                <Icon name="trophy" size={44} color={DARK_ON_GOLD} />
              </View>
            </Float>
          </Animated.View>
          {trophyLanded && <Burst items={['✦', '✧', '✶']} count={12} radius={140} size={22} />}
        </View>

        {/* 3D ribbon banner — pulled up close under the trophy */}
        <Animated.View style={{ transform: [{ translateY: bannerY }, { rotate: bannerRot }], marginTop: -8 }}>
          <Float amount={2.5} rotate={1.2} duration={2600}>
            <Banner3D
              text={isDaily ? 'DAILY CLEARED!' : 'LEVEL CLEARED!'}
              color={theme.primary}
              deep={theme.primaryDeep}
              textColor="#FFFFFF"
              fontSize={Math.min(30, W * 0.068)}
            />
          </Float>
        </Animated.View>

        {/* Stars */}
        <View style={[styles.starRow, COMPACT && { height: 78, marginTop: 8 }]}>
          {[0, 1, 2].map((i) => (
            <SvgStar
              key={i}
              index={i}
              earned={i < stars}
              onLand={() => {
                playSound('correct');
                onStarHaptic?.();
              }}
            />
          ))}
        </View>

        <Reveal delay={1900}>
          <Text style={[styles.rating, { color: theme.accent }]}>{ratingLabel}</Text>
        </Reveal>

        {/* Merit badges — flawless / clean / no-hints / speed emblems for this run */}
        {merits.length > 0 && (
          <View style={styles.meritRow}>
            {merits.map((m, i) => (
              <MeritBadge key={m.label} merit={m} theme={theme} index={i} />
            ))}
          </View>
        )}

        {/* Score + stat pills — no card wrapper, sits right on the background */}
        <Reveal delay={2100} style={{ width: '100%', alignItems: 'center' }}>
          <Text style={[styles.scoreLabel, { color: theme.muted }]}>SCORE</Text>
          <Text style={[styles.score, { color: theme.ink }]}>{display}</Text>
          <View style={styles.metaRow}>
            <View style={[styles.metaPill, { backgroundColor: theme.skyPale }]}>
              <Icon name="clock" size={12} color={theme.skyDeep} />
              <Text style={[styles.metaTxt, { color: theme.skyDeep }]}>{timeText}</Text>
            </View>
            <View style={[styles.metaPill, { backgroundColor: theme.coralPale }]}>
              <Text style={[styles.metaTxt, { color: theme.coralDeep }]}>✕ {mistakes} mistakes</Text>
            </View>
            <View style={[styles.metaPill, { backgroundColor: theme.lavenderPale }]}>
              <Text style={[styles.metaTxt, { color: theme.lavenderDeep }]}>+{xp} XP</Text>
            </View>
          </View>
        </Reveal>

        {/* Actions */}
        <Reveal delay={2600} style={{ width: '100%', gap: 10, marginTop: 28 }}>
          {!adClaimed && (
            <TouchableOpacity activeOpacity={0.9} onPress={takeOver(onWatchAd)} style={[styles.adBtn, { backgroundColor: theme.gold }, SOFT]}>
              <Icon name="video" size={17} color={DARK_ON_GOLD} fill />
              <Text style={[styles.adBtnText, { color: DARK_ON_GOLD }]}>Watch Ad to Double Coins</Text>
              <View style={[styles.adBadge, { backgroundColor: DARK_ON_GOLD }]}>
                <Text style={[styles.adBadgeText, { color: theme.gold }]}>2×</Text>
              </View>
            </TouchableOpacity>
          )}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Home" activeOpacity={0.9} onPress={takeOver(onHome)} style={[styles.homeBtn, { backgroundColor: theme.card }, SOFT]}>
              <Icon name="home" size={22} color={theme.ink} />
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Replay level" activeOpacity={0.9} onPress={takeOver(onReplay)} style={[styles.homeBtn, { backgroundColor: theme.card }, SOFT]}>
              <Icon name="retry" size={22} color={theme.ink} />
            </TouchableOpacity>
            <IdleBounce style={{ flex: 1 }} height={6} interval={2000}>
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={takeOver(isDaily ? onHome : onNext)}
                style={[styles.nextBtn, { backgroundColor: theme.coral, borderBottomColor: theme.coralDeep }, SOFT]}
              >
                <Text style={styles.nextBtnText}>{isDaily ? 'Home' : nextLabel}</Text>
                {!isDaily && <Icon name="chevron" size={18} color="#FFFFFF" />}
                {/* Auto-advance progress: fills the bottom edge over AUTO_NEXT_S. */}
                {!isDaily && (
                  <Animated.View
                    pointerEvents="none"
                    style={[
                      styles.autoBar,
                      {
                        backgroundColor: '#FFFFFF',
                        width: autoProgress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
                      },
                    ]}
                  />
                )}
              </TouchableOpacity>
            </IdleBounce>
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
  // Single fit-to-screen column: flex:1 fills the space above the pinned banner
  // (a sibling below it), so content and banner never overlap and nothing
  // scrolls. The flex:1 spacer inside pins the actions to the bottom.
  content: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 64,
    paddingBottom: 8,
  },
  trophy: {
    width: 96,
    height: 96,
    borderRadius: 999,
    borderWidth: 5,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  trophyGloss: {
    position: 'absolute',
    top: 8,
    left: 14,
    right: 14,
    height: 22,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.4)',
  },
  starRow: { flexDirection: 'row', gap: 6, alignItems: 'center', marginTop: 12, height: 92, justifyContent: 'center' },
  rating: { fontSize: 18, fontFamily: FONT.display, letterSpacing: 3, marginTop: 2 },
  meritRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 10 },
  merit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: 2,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  scoreLabel: { fontSize: 11, fontFamily: FONT.bodyBlack, letterSpacing: 3, marginTop: 12 },
  score: { fontSize: 46, fontFamily: FONT.display, marginTop: -2, marginBottom: 6 },
  metaRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', justifyContent: 'center' },
  metaPill: { borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5, flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaTxt: { fontSize: 12, fontFamily: FONT.bodyHeavy },
  adBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 20,
    borderBottomWidth: 5,
    borderBottomColor: '#D98A00',
    paddingVertical: 13,
  },
  adBtnText: { fontFamily: FONT.bodyBlack, fontSize: 15 },
  adBadge: { borderRadius: 10, paddingHorizontal: 7, paddingVertical: 2 },
  adBadgeText: { fontFamily: FONT.bodyBlack, fontSize: 12 },
  homeBtn: { width: 56, height: 54, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  nextBtn: {
    height: 54,
    borderRadius: 20,
    borderBottomWidth: 5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    // Clip the auto-advance progress bar to the rounded shape.
    overflow: 'hidden',
  },
  nextBtnText: { fontFamily: FONT.display, fontSize: 17, color: '#FFFFFF' },
  // Auto-advance progress fill along the button's bottom edge.
  autoBar: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    height: 4,
    borderTopRightRadius: 2,
    opacity: 0.9,
  },
});
