import React, { useEffect, useState } from 'react';
import { View, Text, Modal, StyleSheet, TouchableOpacity, Pressable, Animated, Dimensions } from 'react-native';
import { dateKey, LEVELS_PER_BAND, BAND_ORDER, bandUnlocked, type Difficulty } from '@shikaku/game-engine';
import { claimLoginReward, LOGIN_CYCLE, type LoginReward } from '@shikaku/rewards';
import { loadSavedGame, type SavedGame } from '@shikaku/storage';
import { useApp } from '../ctx';
import { Btn, Pill, Doodles, Sparkle, TileWord, RAISED, SOFT, useUiFeedback, BOTTOM_NAV_CLEARANCE } from '../ui';
import { FONT } from '../fonts';
import { Icon } from '../Icon';
import { Reveal, Pop, Pulse, Float, IdleBounce, usePressBounce } from '../anim';
import { Burst } from '../fx';
import type { NativeTheme } from '../theme';
import { Tutorial } from '../Tutorial';

/** Per-day candy palette for the daily-reward cells (cycles across the 7 days). */
function dayTint(theme: NativeTheme, i: number): { main: string; deep: string; pale: string } {
  const set = [
    { main: theme.mint, deep: theme.mintDeep, pale: theme.mintPale },
    { main: theme.sky, deep: theme.skyDeep, pale: theme.skyPale },
    { main: theme.lavender, deep: theme.lavenderDeep, pale: theme.lavenderPale },
    { main: theme.lime, deep: theme.limeDeep, pale: theme.limePale },
    { main: theme.coral, deep: theme.coralDeep, pale: theme.coralPale },
    { main: theme.primary, deep: theme.primaryDeep, pale: theme.primaryPale },
    { main: theme.gold, deep: theme.primaryDeep, pale: theme.primaryPale },
  ];
  return set[i % set.length]!;
}

// Brand tile size that always fits: 7 tiles + gaps inside hero padding.
const BRAND_TILE = Math.min(46, Math.floor((Dimensions.get('window').width - 16 * 2 - 18 * 2 - 6 * 5 - 12) / 7));


/** Compact candy button (icon over short label) for the Daily · Stats · Levels row. */
function MiniBtn({
  theme,
  icon,
  label,
  main,
  deep,
  labelColor,
  onPress,
}: {
  theme: NativeTheme;
  icon: string;
  label: string;
  main: string;
  deep: string;
  labelColor: string;
  onPress: () => void;
}) {
  const { transform, onPressIn, onPressOut } = usePressBounce(0.9);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={{ flex: 1 }}
    >
      <Animated.View
        style={[
          styles.miniBtn,
          { backgroundColor: main, borderBottomColor: deep, transform },
          SOFT,
        ]}
      >
        <Icon name={icon} size={16} color={labelColor} />
        <Text style={{ color: labelColor, fontFamily: FONT.display, fontSize: 13, letterSpacing: 0.5 }}>
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

export function Home() {
  const { profile, update, store, theme, go, insets } = useApp();
  const feedback = useUiFeedback();
  const today = dateKey(new Date());
  const dailyDone = profile.streak.lastDailyKey === today;
  const [saved, setSaved] = useState<SavedGame | null>(null);
  useEffect(() => { void loadSavedGame(store).then(setSaved); }, [store]);

  const totalStars = Object.values(profile.starsByLevel).reduce((a, b) => a + b, 0);
  const animate = !profile.settings.reducedMotion;

  /** PLAY NOW → resume the saved game, or jump to the level where progress stopped. */
  function playNow() {
    if (saved) {
      go({ screen: 'game', mode: saved.mode as Difficulty | 'daily', level: saved.level ?? undefined });
      return;
    }
    // Furthest band with progress; rolls into the next band once complete AND
    // that next band is actually unlocked (else it stays in the current band).
    const completedByBand: Partial<Record<Difficulty, number>> = {};
    for (const b of BAND_ORDER) completedByBand[b] = profile.completedLevels[b]?.length ?? 0;
    for (let i = BAND_ORDER.length - 1; i >= 0; i--) {
      const d = BAND_ORDER[i]!;
      const done = completedByBand[d] ?? 0;
      if (done === 0) continue;
      const next = i < BAND_ORDER.length - 1 ? BAND_ORDER[i + 1]! : null;
      if (done >= LEVELS_PER_BAND && next && bandUnlocked(next, completedByBand)) {
        go({ screen: 'game', mode: next, level: (completedByBand[next] ?? 0) + 1 });
      } else {
        go({ screen: 'game', mode: d, level: Math.min(done + 1, LEVELS_PER_BAND) });
      }
      return;
    }
    go({ screen: 'game', mode: 'easy', level: 1 });
  }

  return (
    <View style={{ flex: 1 }}>
      <Doodles theme={theme} animate={animate} />

      {/* Hero — one full-screen golden play card. Margins track the safe-area
          insets so the top bar clears the notch and the card clears the floating
          nav + gesture bar. */}
      <Reveal from={-8} style={{ flex: 1 }}>
        <View style={[styles.hero, { marginTop: 16 + insets.top, marginBottom: BOTTOM_NAV_CLEARANCE(insets.bottom) + 12, backgroundColor: theme.primary, shadowColor: theme.primaryDeep }]}>
          {/* decorative accents inside the hero */}
          <Sparkle size={18} color="rgba(255,255,255,0.8)" style={{ position: 'absolute', top: 26, left: 26 }} />
          <Sparkle size={12} color="rgba(255,255,255,0.65)" style={{ position: 'absolute', top: 70, right: 38 }} />
          <Sparkle size={14} color="rgba(255,255,255,0.6)" style={{ position: 'absolute', bottom: 120, left: 34 }} />
          <View style={[styles.heroBubble, { top: -40, right: -36, width: 160, height: 160 }]} />
          <View style={[styles.heroBubble, { bottom: -56, left: -44, width: 190, height: 190 }]} />
          <View style={[styles.heroBubble, { top: '42%', right: -50, width: 110, height: 110 }]} />

          {/* Top bar — coins · stars · streak */}
          <View style={styles.topbar}>
            <Pill theme={theme}>
              <Icon name="coins" size={15} color={theme.gold} style={{ marginRight: 5 }} />
              <Text style={[styles.pillNum, { color: theme.ink }]}>{profile.coins}</Text>
            </Pill>
            <Pill theme={theme}>
              <Icon name="star" size={15} color={theme.gold} fill style={{ marginRight: 5 }} />
              <Text style={[styles.pillNum, { color: theme.ink }]}>{totalStars}</Text>
            </Pill>
            <View style={{ flex: 1 }} />
            <Pill theme={theme}>
              <Icon name="flame" size={15} color={theme.coral} fill style={{ marginRight: 5 }} />
              <Text style={[styles.pillNum, { color: theme.ink }]}>{profile.streak.current}</Text>
            </Pill>
          </View>

          {/* Everything centered: dancing brand tiles, tagline, then the CTAs */}
          <View style={{ flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center' }}>
            <TileWord word="SHIKAKU" theme={theme} size={BRAND_TILE} animate={animate} />
            <Text style={[styles.tagline, { color: theme.onAccent }]}>THE ART OF LOGICAL GEOMETRY</Text>

            <View style={{ width: '100%', marginTop: 34, gap: 12 }}>
              <IdleBounce enabled={animate}>
                <Btn theme={theme} variant="coral" icon="rocket" onPress={playNow}>
                  PLAY NOW
                </Btn>
              </IdleBounce>
              {/* Compact secondary actions: Daily · Stats · Levels in one row. */}
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <MiniBtn
                  theme={theme}
                  icon="calendar"
                  label={dailyDone ? 'DONE' : 'DAILY'}
                  main={dailyDone ? theme.card : theme.sky}
                  deep={dailyDone ? theme.gridLine : theme.skyDeep}
                  labelColor={dailyDone ? theme.muted : '#FFFFFF'}
                  onPress={() => { feedback(); go({ screen: 'game', mode: 'daily' }); }}
                />
                <MiniBtn
                  theme={theme}
                  icon="chart"
                  label="STATS"
                  main={theme.card}
                  deep={theme.gridLine}
                  labelColor={theme.ink}
                  onPress={() => { feedback(); go({ screen: 'stats' }); }}
                />
                <MiniBtn
                  theme={theme}
                  icon="map"
                  label="LEVELS"
                  main={theme.mint}
                  deep={theme.mintDeep}
                  labelColor="#FFFFFF"
                  onPress={() => { feedback(); go({ screen: 'difficulty' }); }}
                />
              </View>
            </View>
          </View>
        </View>
      </Reveal>

      {!profile.onboarded && (
        <Modal transparent visible animationType="fade">
          <Tutorial theme={theme} onDone={() => update((p) => void (p.onboarded = true))} />
        </Modal>
      )}

      {profile.onboarded && <DailyLogin today={today} />}
    </View>
  );
}

function DayCell({ dayNum, ic, label, isToday, claimed, delay }: { dayNum: number; ic: string; label: string; isToday: boolean; claimed: boolean; delay: number }) {
  const { theme } = useApp();
  const tint = dayTint(theme, dayNum - 1);
  const big = isToday;
  // Today = filled candy tile that hops; claimed = faded; upcoming = soft pale tile.
  const fill = isToday ? tint.main : claimed ? theme.gridLine : tint.pale;
  const lip = isToday ? tint.deep : claimed ? theme.gridLine : tint.pale;
  const iconColor = isToday ? '#FFFFFF' : claimed ? theme.muted : tint.deep;
  const inner = (
    <View style={{ alignItems: 'center' }}>
      {/* floating TODAY ribbon */}
      {isToday && (
        <View style={[styles.todayTag, { backgroundColor: theme.coral }, SOFT]}>
          <Text style={{ color: '#FFFFFF', fontSize: 9, fontFamily: FONT.bodyBlack, letterSpacing: 0.5 }}>TODAY</Text>
        </View>
      )}
      <View
        style={[
          styles.dayCell,
          {
            width: '100%',
            marginBottom: 0,
            backgroundColor: fill,
            borderBottomWidth: 5,
            borderBottomColor: lip,
          },
          !claimed && SOFT,
        ]}
      >
        <Text style={{ color: isToday ? 'rgba(255,255,255,0.85)' : theme.muted, fontSize: 10, fontFamily: FONT.bodyBlack, letterSpacing: 0.5 }}>
          DAY {dayNum}
        </Text>
        {/* glossy reward medallion */}
        <View style={[styles.dayMedal, { backgroundColor: isToday ? 'rgba(255,255,255,0.25)' : '#FFFFFF' }]}>
          <View style={styles.dayMedalGloss} />
          <Icon name={ic} size={20} color={iconColor} />
        </View>
        <Text style={{ color: isToday ? '#FFFFFF' : claimed ? theme.muted : tint.deep, fontSize: 12, fontFamily: FONT.bodyBlack, marginTop: 5 }}>
          {label}
        </Text>
        {/* claimed stamp */}
        {claimed && (
          <View style={[styles.claimStamp, { backgroundColor: theme.lime }]}>
            <Icon name="check" size={13} color="#FFFFFF" />
          </View>
        )}
      </View>
      {isToday && <Burst items={['✦', '✧']} count={5} radius={46} size={12} delay={delay + 200} />}
    </View>
  );
  return (
    <Pop delay={delay} style={{ width: '31%', marginBottom: 12 }}>
      {big ? (
        <Float amount={3} rotate={1.5} duration={1600}>{inner}</Float>
      ) : (
        inner
      )}
    </Pop>
  );
}

function rewardLabel(r: LoginReward): { ic: string; label: string } {
  switch (r.kind) {
    case 'coins': return { ic: 'coins', label: `${r.amount}c` };
    case 'hint': return { ic: 'bulb', label: 'HINT' };
    case 'themeFragment': return { ic: 'puzzle', label: 'FRAG' };
    case 'premiumChest': return { ic: 'gift', label: 'EPIC' };
  }
}

function DailyLogin({ today }: { today: string }) {
  const { profile, update, theme } = useApp();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const r = claimLoginReward({ lastLoginRewardKey: profile.streak.lastLoginRewardKey, loginCycleDay: profile.streak.loginCycleDay }, today);
    if (r.claimable) setOpen(true);
  }, [today, profile.streak.lastLoginRewardKey, profile.streak.loginCycleDay]);
  if (!open) return null;

  const res = claimLoginReward({ lastLoginRewardKey: profile.streak.lastLoginRewardKey, loginCycleDay: profile.streak.loginCycleDay }, today);
  const todayIndex = res.loginCycleDay;

  function claim() {
    update((p) => {
      const r = claimLoginReward({ lastLoginRewardKey: p.streak.lastLoginRewardKey, loginCycleDay: p.streak.loginCycleDay }, today);
      if (!r.claimable || !r.reward) return;
      p.streak.lastLoginRewardKey = r.lastLoginRewardKey;
      p.streak.loginCycleDay = r.loginCycleDay;
      if (r.reward.kind === 'coins') p.coins += r.reward.amount;
      else if (r.reward.kind === 'hint') p.hints += r.reward.amount;
      else p.coins += 100;
    });
    setOpen(false);
  }

  return (
    <Modal transparent visible animationType="fade" onRequestClose={() => setOpen(false)}>
      <View style={styles.overlay}>
        <View style={[styles.modal, { backgroundColor: theme.card }, RAISED]}>
          <TouchableOpacity onPress={() => setOpen(false)} style={styles.closeX}>
            <Icon name="undo" size={20} color={theme.muted} />
          </TouchableOpacity>
          <Pop delay={80} style={{ alignItems: 'center' }}>
            <View style={[styles.dlIcon, { backgroundColor: theme.primaryPale }]}>
              <Icon name="gift" size={30} color={theme.lavenderDeep} />
            </View>
          </Pop>
          <Reveal delay={180}>
            <Text style={[styles.modalTitle, { color: theme.ink, fontSize: 26, marginTop: 14 }]}>Daily Reward!</Text>
            <Text style={{ color: theme.muted, textAlign: 'center', marginTop: 6, fontFamily: FONT.body }}>
              Don&apos;t break your streak — claim today&apos;s bonus.
            </Text>
          </Reveal>

          <View style={styles.cycle}>
            {LOGIN_CYCLE.map((r, i) => {
              const info = rewardLabel(r);
              return (
                <DayCell
                  key={i}
                  dayNum={i + 1}
                  ic={info.ic}
                  label={info.label}
                  isToday={i === todayIndex}
                  claimed={i < todayIndex}
                  delay={280 + i * 70}
                />
              );
            })}
          </View>

          <Reveal delay={820} style={{ width: '100%' }}>
            <Btn theme={theme} variant="primary" onPress={claim}>CLAIM</Btn>
          </Reveal>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  hero: {
    flex: 1,
    // marginTop / marginBottom are set inline from safe-area insets in Home().
    marginHorizontal: 16,
    borderRadius: 34,
    paddingVertical: 22,
    paddingHorizontal: 18,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.35,
    shadowRadius: 20,
    elevation: 10,
  },
  heroBubble: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.18)' },
  topbar: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pillTxt: { fontSize: 14 },
  pillNum: { fontSize: 14, fontFamily: FONT.bodyBlack },
  tagline: { textAlign: 'center', marginTop: 18, fontSize: 11, letterSpacing: 3, fontFamily: FONT.bodyBlack, opacity: 0.75 },
  miniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 48,
    borderRadius: 18,
    borderBottomWidth: 4,
  },

  overlay: { flex: 1, backgroundColor: 'rgba(58,47,26,0.45)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  modal: { borderRadius: 30, padding: 24, width: '100%', maxWidth: 380 },
  modalTitle: { fontSize: 20, fontFamily: FONT.display, textAlign: 'center' },
  closeX: { position: 'absolute', top: 14, right: 14, width: 32, height: 32, alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  dlIcon: { width: 64, height: 64, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  cycle: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginVertical: 22 },
  dayCell: { width: '100%', borderRadius: 20, paddingVertical: 12, paddingHorizontal: 4, alignItems: 'center' },
  dayMedal: { width: 40, height: 40, borderRadius: 999, alignItems: 'center', justifyContent: 'center', marginTop: 8, overflow: 'hidden' },
  dayMedalGloss: { position: 'absolute', top: 4, left: 7, right: 7, height: 8, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.5)' },
  claimStamp: { position: 'absolute', top: -6, right: -6, width: 22, height: 22, borderRadius: 999, borderWidth: 2, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  todayTag: { position: 'absolute', top: -8, zIndex: 3, alignSelf: 'center', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
});
