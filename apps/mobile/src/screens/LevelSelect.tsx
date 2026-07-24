import React, { useEffect, useRef } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Animated, Easing, StyleSheet } from 'react-native';
import type { Difficulty } from '@shikaku/game-engine';
import { LEVELS_PER_BAND } from '@shikaku/game-engine';
import { useApp } from '../ctx';
import { Pill, Stars, BackButton, Doodles, SOFT } from '../ui';
import { FONT } from '../fonts';
import { Icon } from '../Icon';
import { Pop, Reveal, Pulse } from '../anim';

const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);

function LevelNode({
  n,
  completed,
  current,
  unlocked,
  stars,
  delay,
  onPress,
}: {
  n: number;
  completed: boolean;
  current: boolean;
  unlocked: boolean;
  stars: number;
  delay: number;
  onPress: () => void;
}) {
  const { theme } = useApp();
  // Completed nodes cycle through candy colors so the path feels like a trail of sweets.
  const doneTints = [theme.mint, theme.sky, theme.lavender, theme.lime];
  const doneTint = doneTints[n % doneTints.length]!;
  const wobble = [-3, 2, -2, 3][n % 4]!;
  return (
    <Pop delay={delay} style={styles.nodeCell}>
      <Pulse peak={1.08} duration={800} enabled={current}>
        <TouchableOpacity
          disabled={!unlocked}
          onPress={onPress}
          activeOpacity={0.8}
          style={[
            styles.node,
            current
              ? [{ backgroundColor: theme.primary, borderBottomWidth: 5, borderBottomColor: theme.primaryDeep }, SOFT]
              : completed
              ? [{ backgroundColor: doneTint, borderBottomWidth: 4, borderBottomColor: 'rgba(0,0,0,0.14)', transform: [{ rotate: `${wobble}deg` }] }, SOFT]
              : { backgroundColor: theme.card, opacity: 0.55 },
          ]}
        >
          {unlocked ? (
            <Text style={{ color: current ? theme.onAccent : completed ? '#FFFFFF' : theme.muted, fontFamily: FONT.display, fontSize: 23 }}>{n}</Text>
          ) : (
            <Icon name="lock" size={20} color={theme.muted} />
          )}
          {completed && (
            <View style={[styles.checkBadge, { backgroundColor: theme.gold, borderColor: theme.bg }]}>
              <Icon name="check" size={11} color="#5A3E00" />
            </View>
          )}
        </TouchableOpacity>
      </Pulse>
      {completed ? (
        <Stars value={stars} theme={theme} size={11} />
      ) : current ? (
        <Text style={{ color: theme.accent, fontFamily: FONT.bodyBlack, fontSize: 11, letterSpacing: 1, marginTop: 4 }}>PLAY</Text>
      ) : (
        <Text style={{ color: theme.muted, fontSize: 12, marginTop: 4, fontFamily: FONT.bodyBold }}>{n}</Text>
      )}
    </Pop>
  );
}

export function LevelSelect({ difficulty }: { difficulty: Difficulty }) {
  const { profile, theme, go, leftHand, insets } = useApp();
  const doneCount = profile.completedLevels[difficulty]?.length ?? 0;
  const pct = doneCount / LEVELS_PER_BAND;
  const fill = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(fill, { toValue: pct, duration: 700, delay: 200, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [pct, fill]);
  const fillWidth = fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  return (
    <View style={{ flex: 1 }}>
      <Doodles theme={theme} animate={!profile.settings.reducedMotion} />
      <ScrollView contentContainerStyle={[styles.page, { paddingTop: 16 + insets.top, paddingBottom: 40 + insets.bottom }]}>
        {/* Header */}
        <View style={[styles.topbar, leftHand && { flexDirection: 'row-reverse' }]}>
          <BackButton theme={theme} onPress={() => go({ screen: 'difficulty' })} />
          <View style={{ flex: 1, marginLeft: leftHand ? 0 : 12, marginRight: leftHand ? 12 : 0 }}>
            <Text style={[styles.title, { color: theme.ink }, leftHand && { textAlign: 'right' }]}>{cap(difficulty)}</Text>
            <Text style={[styles.seq, { color: theme.muted }, leftHand && { textAlign: 'right' }]}>LEVEL MAP</Text>
          </View>
          <Pill theme={theme}>
            <Icon name="coins" size={14} color={theme.gold} style={{ marginRight: 5 }} />
            <Text style={{ color: theme.ink, fontFamily: FONT.bodyBlack, fontSize: 14 }}>{profile.coins}</Text>
          </Pill>
        </View>

        {/* Progress */}
        <Reveal delay={120}>
          <View style={[styles.progressCard, { backgroundColor: theme.card }, SOFT]}>
            <View style={styles.progressRow}>
              <Text style={{ color: theme.ink, fontFamily: FONT.bodyHeavy }}>{doneCount} / {LEVELS_PER_BAND} completed</Text>
              <Text style={{ color: theme.mintDeep, fontFamily: FONT.bodyBlack }}>{Math.round(pct * 100)}%</Text>
            </View>
            <View style={[styles.progressTrack, { backgroundColor: theme.mintPale }]}>
              <Animated.View style={{ height: '100%', width: fillWidth, backgroundColor: theme.mint, borderRadius: 999 }} />
            </View>
          </View>
        </Reveal>

        {/* Level nodes */}
        <View style={styles.grid}>
          {Array.from({ length: LEVELS_PER_BAND }, (_, i) => {
            const n = i + 1;
            const completed = n <= doneCount;
            const current = n === doneCount + 1;
            return (
              <LevelNode
                key={n}
                n={n}
                completed={completed}
                current={current}
                unlocked={completed || current}
                stars={profile.starsByLevel[`${difficulty}-${n}`] ?? 0}
                delay={220 + Math.min(i, 22) * 26}
                onPress={() => go({ screen: 'game', mode: difficulty, level: n })}
              />
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const NODE = 64;

const styles = StyleSheet.create({
  page: { padding: 16, paddingTop: 52, paddingBottom: 40 },
  topbar: { flexDirection: 'row', alignItems: 'center' },
  title: { fontSize: 26, fontFamily: FONT.display },
  seq: { fontSize: 11, fontFamily: FONT.bodyBlack, letterSpacing: 2, marginTop: -2 },
  progressCard: { borderRadius: 22, padding: 16, marginTop: 20 },
  progressTrack: { height: 10, borderRadius: 999, overflow: 'hidden', marginTop: 10 },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: 22 },
  nodeCell: { width: '25%', alignItems: 'center', marginBottom: 20 },
  node: { width: NODE, height: NODE, borderRadius: NODE * 0.36, alignItems: 'center', justifyContent: 'center' },
  checkBadge: { position: 'absolute', top: -6, right: -4, width: 20, height: 20, borderRadius: 999, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
