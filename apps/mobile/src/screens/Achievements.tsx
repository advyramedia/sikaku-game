import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { evaluate, type AchievementCategory, type PlayerMetrics } from '@shikaku/achievements';
import { useApp } from '../ctx';
import { Card, BackButton, Doodles, Pill, BOTTOM_NAV_CLEARANCE } from '../ui';
import { Icon } from '../Icon';
import { FONT } from '../fonts';
import { Reveal } from '../anim';

const CATS: AchievementCategory[] = ['progress', 'skill', 'streak'];
const CAT_ICON: Partial<Record<AchievementCategory, string>> = { progress: 'rocket', skill: 'target', streak: 'flame' };

export function Achievements() {
  const { profile, theme, go, leftHand, insets } = useApp();
  const [cat, setCat] = useState<AchievementCategory>('progress');
  const metrics: PlayerMetrics = useMemo(
    () => ({
      puzzlesSolved: profile.stats.puzzlesSolved,
      perfectSolves: profile.stats.perfectSolves,
      noHintSolves: 0,
      fastSolves: 0,
      longestStreak: profile.streak.longest,
    }),
    [profile.stats, profile.streak.longest],
  );
  const all = evaluate(metrics);
  const list = all.filter((p) => p.achievement.category === cat);
  const unlocked = all.filter((p) => p.unlocked).length;

  const catTint = (c: AchievementCategory) =>
    c === 'progress'
      ? { deep: theme.mintDeep, main: theme.mint }
      : c === 'skill'
      ? { deep: theme.skyDeep, main: theme.sky }
      : { deep: theme.coralDeep, main: theme.coral };

  return (
    <View style={{ flex: 1 }}>
      <Doodles theme={theme} animate={!profile.settings.reducedMotion} />
      <ScrollView contentContainerStyle={[styles.page, { paddingTop: 16 + insets.top, paddingBottom: BOTTOM_NAV_CLEARANCE(insets.bottom) }]}>
        <View style={[styles.topbar, leftHand && { flexDirection: 'row-reverse' }]}>
          <BackButton theme={theme} onPress={() => go({ screen: 'home' })} />
          <Pill theme={theme}>
            <Icon name="medal" size={15} color={theme.gold} style={{ marginRight: 5 }} />
            <Text style={{ color: theme.ink, fontFamily: FONT.bodyBlack, fontSize: 14 }}>{unlocked}/{all.length}</Text>
          </Pill>
        </View>
        <Text style={[styles.title, { color: theme.ink }]}>Achievements</Text>

        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 6 }}>
          {CATS.map((c) => {
            const active = cat === c;
            const tint = catTint(c);
            return (
              <TouchableOpacity
                key={c}
                onPress={() => setCat(c)}
                activeOpacity={0.85}
                style={[styles.chip, { backgroundColor: active ? tint.main : theme.card }]}
              >
                <Icon name={CAT_ICON[c]!} size={14} color={active ? '#FFFFFF' : theme.muted} />
                <Text style={{ color: active ? '#FFFFFF' : theme.muted, fontFamily: FONT.bodyBlack, fontSize: 13 }}>
                  {c[0]!.toUpperCase() + c.slice(1)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {list.map((p, i) => {
          const tint = catTint(cat);
          const pct = Math.min(1, p.current / p.achievement.threshold);
          return (
            <Reveal key={p.achievement.id} delay={100 + i * 55}>
              <Card theme={theme} style={{ borderRadius: 22, opacity: p.unlocked ? 1 : 0.9 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={[styles.medal, { backgroundColor: p.unlocked ? theme.primaryPale : theme.gridLine }]}>
                    <Icon name={p.unlocked ? 'trophy' : 'lock'} size={20} color={p.unlocked ? theme.accent : theme.muted} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: theme.ink, fontFamily: FONT.displayBold, fontSize: 15 }}>{p.achievement.title}</Text>
                    <Text style={{ color: theme.muted, fontSize: 12, fontFamily: FONT.body }}>{p.achievement.description}</Text>
                    {!p.unlocked && (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 7 }}>
                        <View style={{ flex: 1, height: 7, borderRadius: 999, backgroundColor: theme.gridLine, overflow: 'hidden' }}>
                          <View style={{ height: '100%', width: `${pct * 100}%`, backgroundColor: tint.main, borderRadius: 999 }} />
                        </View>
                        <Text style={{ color: tint.deep, fontFamily: FONT.bodyBlack, fontSize: 12 }}>
                          {p.current}/{p.achievement.threshold}
                        </Text>
                      </View>
                    )}
                  </View>
                </View>
              </Card>
            </Reveal>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingTop: 56, paddingBottom: 110 },
  topbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  title: { fontSize: 30, fontFamily: FONT.display, marginBottom: 12 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999 },
  medal: { width: 46, height: 46, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
