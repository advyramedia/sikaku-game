import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { levelFromXp } from '@shikaku/rewards';
import { useApp } from '../ctx';
import { Card, Pill, BackButton, Doodles, ProgressRing, fmtTime, BOTTOM_NAV_CLEARANCE } from '../ui';
import { FONT } from '../fonts';
import { Icon } from '../Icon';
import { Reveal } from '../anim';

export function Stats() {
  const { profile, theme, go, leftHand, insets } = useApp();
  const s = profile.stats;
  const lvl = levelFromXp(profile.xp);
  const avg = s.puzzlesSolved > 0 ? Math.round(s.totalTimeSeconds / s.puzzlesSolved) : 0;
  const tiles: Array<{ label: string; value: string; ic: string; pale: string; deep: string }> = [
    { label: 'Puzzles Solved', value: String(s.puzzlesSolved), ic: 'puzzle', pale: theme.mintPale, deep: theme.mintDeep },
    { label: 'Perfect Solves', value: String(s.perfectSolves), ic: 'gem', pale: theme.skyPale, deep: theme.skyDeep },
    { label: 'Hints Used', value: String(s.hintsUsed), ic: 'bulb', pale: theme.primaryPale, deep: theme.accent },
    { label: 'Average Time', value: s.puzzlesSolved ? fmtTime(avg) : '—', ic: 'clock', pale: theme.lavenderPale, deep: theme.lavenderDeep },
    { label: 'Best Time', value: s.bestTimeSeconds == null ? '—' : fmtTime(s.bestTimeSeconds), ic: 'zap', pale: theme.coralPale, deep: theme.coralDeep },
    { label: 'Current Streak', value: `${profile.streak.current}d`, ic: 'flame', pale: theme.limePale, deep: theme.limeDeep },
  ];
  const xpPct = lvl.xpForNext > 0 ? lvl.xpIntoLevel / lvl.xpForNext : 0;
  return (
    <View style={{ flex: 1 }}>
      <Doodles theme={theme} animate={!profile.settings.reducedMotion} />
      <ScrollView contentContainerStyle={[styles.page, { paddingTop: 16 + insets.top, paddingBottom: BOTTOM_NAV_CLEARANCE(insets.bottom) }]}>
        <View style={[styles.topbar, leftHand && { flexDirection: 'row-reverse' }]}>
          <BackButton theme={theme} onPress={() => go({ screen: 'home' })} />
          <Pill theme={theme}>
            <Icon name="coins" size={14} color={theme.gold} style={{ marginRight: 5 }} />
            <Text style={{ color: theme.ink, fontFamily: FONT.bodyHeavy, fontSize: 14 }}>{profile.coins}</Text>
          </Pill>
        </View>
        <Text style={[styles.title, { color: theme.ink }]}>Statistics</Text>

        {/* Level hero */}
        <Reveal delay={80}>
          <Card theme={theme} style={{ flexDirection: 'row', alignItems: 'center', gap: 16, borderRadius: 28 }}>
            <ProgressRing value={xpPct} size={72} stroke={7} color={theme.lavender} track={theme.lavenderPale}>
              <Text style={{ color: theme.ink, fontFamily: FONT.display, fontSize: 24 }}>{lvl.level}</Text>
            </ProgressRing>
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.lavenderDeep, fontFamily: FONT.bodyBlack, fontSize: 11, letterSpacing: 1.5 }}>PLAYER LEVEL</Text>
              <Text style={{ color: theme.ink, fontFamily: FONT.display, fontSize: 22 }}>Level {lvl.level}</Text>
              <Text style={{ color: theme.muted, fontFamily: FONT.bodyBold, fontSize: 13 }}>{lvl.xpIntoLevel} / {lvl.xpForNext} XP</Text>
            </View>
          </Card>
        </Reveal>

        {/* Stat tiles */}
        <View style={styles.grid}>
          {tiles.map((t, i) => (
            <Reveal key={t.label} delay={140 + i * 55} style={{ width: '48%', marginBottom: 12 }}>
              <Card theme={theme} style={{ marginTop: 0, alignItems: 'flex-start', borderRadius: 22 }}>
                <View style={[styles.glyph, { backgroundColor: t.pale }]}>
                  <Icon name={t.ic} size={20} color={t.deep} />
                </View>
                <Text style={{ color: t.deep, fontFamily: FONT.display, fontSize: 26, marginTop: 8 }}>{t.value}</Text>
                <Text style={{ color: theme.muted, fontFamily: FONT.bodyHeavy, fontSize: 12 }}>{t.label}</Text>
              </Card>
            </Reveal>
          ))}
        </View>

        <Reveal delay={140 + tiles.length * 55}>
          <Card theme={theme} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderRadius: 22 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Icon name="trophy" size={18} color={theme.gold} />
              <Text style={{ color: theme.ink, fontFamily: FONT.bodyHeavy }}>Longest Streak</Text>
            </View>
            <Text style={{ color: theme.accent, fontFamily: FONT.display, fontSize: 20 }}>{profile.streak.longest} days</Text>
          </Card>
        </Reveal>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingTop: 56, paddingBottom: 110 },
  topbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  title: { fontSize: 30, fontFamily: FONT.display, marginBottom: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: 12 },
  glyph: { width: 38, height: 38, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
