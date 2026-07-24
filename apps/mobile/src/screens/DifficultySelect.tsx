import React from 'react';
import { View, Text, ScrollView, Pressable, Animated, StyleSheet } from 'react-native';
import type { Difficulty } from '@shikaku/game-engine';
import { LEVELS_PER_BAND, UNLOCK_PREREQS, UNLOCK_THRESHOLD, bandUnlocked } from '@shikaku/game-engine';
import { useApp } from '../ctx';
import { Pill, ProgressRing, Stars, BackButton, Doodles, fmtTime, RAISED, useUiFeedback, BOTTOM_NAV_CLEARANCE } from '../ui';
import { FONT } from '../fonts';
import type { NativeTheme } from '../theme';
import { Icon } from '../Icon';
import { Reveal, usePressBounce } from '../anim';

const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);

interface Band {
  id: Difficulty;
  icon: string;
  label: string;
  size: string;
  /** Candy accents for this band. */
  tint: (t: NativeTheme) => { main: string; deep: string; pale: string };
}

const BANDS: Band[] = [
  { id: 'easy', icon: 'sprout', label: 'Easy', size: '5×5 – 7×7', tint: (t) => ({ main: t.lime, deep: t.limeDeep, pale: t.limePale }) },
  { id: 'medium', icon: 'star', label: 'Medium', size: '8×8 – 9×9', tint: (t) => ({ main: t.primary, deep: t.accent, pale: t.primaryPale }) },
  { id: 'hard', icon: 'flame', label: 'Hard', size: '10×10 – 12×12', tint: (t) => ({ main: t.coral, deep: t.coralDeep, pale: t.coralPale }) },
  { id: 'expert', icon: 'gem', label: 'Expert', size: '14×14 – 16×16', tint: (t) => ({ main: t.sky, deep: t.skyDeep, pale: t.skyPale }) },
  { id: 'master', icon: 'crown', label: 'Master', size: '20×20', tint: (t) => ({ main: t.lavender, deep: t.lavenderDeep, pale: t.lavenderPale }) },
];

/** Human-readable unlock requirement, e.g. "50% OF EASY & MEDIUM". */
function unlockHint(id: Difficulty): string {
  const prereqs = UNLOCK_PREREQS[id] ?? [];
  if (prereqs.length === 0) return 'LOCKED';
  const pct = Math.round(UNLOCK_THRESHOLD * 100);
  return `${pct}% OF ${prereqs.map((p) => cap(p).toUpperCase()).join(' & ')}`;
}

function BandCard({
  band,
  locked,
  complete,
  pct,
  avgStars,
  best,
  started,
  lockLabel,
  delay,
  onPress,
}: {
  band: Band;
  locked: boolean;
  complete: boolean;
  pct: number;
  avgStars: number;
  best: number | null;
  started: boolean;
  lockLabel: string;
  delay: number;
  onPress: () => void;
}) {
  const { theme } = useApp();
  const feedback = useUiFeedback();
  const { transform, onPressIn, onPressOut } = usePressBounce(0.97);
  const tint = band.tint(theme);
  const statusColor = complete ? theme.gold : locked ? theme.muted : tint.deep;
  const statusText = locked
    ? lockLabel
    : complete
    ? '100% COMPLETE'
    : started
    ? 'IN PROGRESS'
    : 'NOT STARTED';
  return (
    <Reveal delay={delay}>
      <Pressable
        disabled={locked}
        onPress={() => { feedback(); onPress(); }}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
      >
        <Animated.View style={[styles.card, { backgroundColor: theme.card, opacity: locked ? 0.55 : 1 }, { transform }, RAISED]}>
          {/* colored edge blob so every band has its own personality */}
          <View style={[styles.edge, { backgroundColor: tint.main }]} />
          {locked ? (
            <View style={[styles.lockRing, { backgroundColor: theme.gridLine }]}>
              <Icon name="lock" size={22} color={theme.muted} />
            </View>
          ) : (
            <ProgressRing value={pct / 100} size={58} stroke={5} color={complete ? theme.gold : tint.main} track={tint.pale}>
              {complete ? (
                <Icon name="check" size={22} color={theme.gold} />
              ) : (
                <Text style={{ color: theme.ink, fontFamily: FONT.displayBold, fontSize: 13 }}>{pct}%</Text>
              )}
            </ProgressRing>
          )}

          <View style={{ flex: 1, marginLeft: 16 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Icon name={band.icon} size={20} color={locked ? theme.muted : tint.deep} />
              <Text style={[styles.cardTitle, { color: locked ? theme.muted : theme.ink }]}>{band.label}</Text>
            </View>
            <Text style={[styles.cardSize, { color: theme.muted }]}>{band.size}</Text>
            <Text style={[styles.cardStatus, { color: statusColor }]}>{statusText}</Text>
          </View>

          {!locked && (
            <View style={{ alignItems: 'flex-end', justifyContent: 'space-between', alignSelf: 'stretch' }}>
              <Stars value={avgStars} theme={theme} size={16} />
              <Text style={[styles.best, { color: theme.muted }]}>
                {best != null ? `Best: ${fmtTime(best)}` : '—'}
              </Text>
            </View>
          )}
        </Animated.View>
      </Pressable>
    </Reveal>
  );
}

export function DifficultySelect() {
  const { profile, theme, go, leftHand, insets } = useApp();

  // Completed level counts per band drive the completion-based unlock rule
  // (a band opens once 50% of each prerequisite band is done — see engine).
  const completedByBand: Partial<Record<Difficulty, number>> = {};
  for (const b of BANDS) completedByBand[b.id] = profile.completedLevels[b.id]?.length ?? 0;

  function summary(id: Difficulty) {
    const ids = profile.completedLevels[id] ?? [];
    const done = ids.length;
    const pct = Math.round((done / LEVELS_PER_BAND) * 100);
    const starsList = ids.map((lid) => profile.starsByLevel[lid] ?? 0);
    const avgStars = starsList.length ? Math.round(starsList.reduce((a, b) => a + b, 0) / starsList.length) : 0;
    const times = ids.map((lid) => profile.bestTimeByLevel[lid]).filter((t): t is number => t != null);
    const best = times.length ? Math.min(...times) : null;
    return { done, pct, avgStars, best };
  }

  return (
    <View style={{ flex: 1 }}>
      <Doodles theme={theme} animate={!profile.settings.reducedMotion} />
      <ScrollView contentContainerStyle={[styles.page, { paddingTop: 16 + insets.top, paddingBottom: BOTTOM_NAV_CLEARANCE(insets.bottom) }]}>
        <View style={[styles.topbar, leftHand && { flexDirection: 'row-reverse' }]}>
          <BackButton theme={theme} onPress={() => go({ screen: 'home' })} />
          <View style={{ flex: 1 }} />
          <Pill theme={theme}>
            <Icon name="coins" size={14} color={theme.gold} style={{ marginRight: 5 }} />
            <Text style={{ color: theme.ink, fontFamily: FONT.bodyBlack, fontSize: 14 }}>{profile.coins}</Text>
          </Pill>
        </View>

        <Text style={[styles.title, { color: theme.ink }]}>Pick your challenge</Text>
        <Text style={[styles.sub, { color: theme.muted }]}>Refine your logic, conquer the grid ✨</Text>

        <View style={{ marginTop: 20 }}>
          {BANDS.map((b, i) => {
            const s = summary(b.id);
            const locked = !bandUnlocked(b.id, completedByBand);
            return (
              <BandCard
                key={b.id}
                band={b}
                locked={locked}
                complete={s.pct >= 100}
                pct={s.pct}
                avgStars={s.avgStars}
                best={s.best}
                started={s.done > 0}
                lockLabel={unlockHint(b.id)}
                delay={140 + i * 80}
                onPress={() => go({ screen: 'levels', difficulty: b.id })}
              />
            );
          })}

          {/* Infinite — unlocks alongside Hard (same 50%-of-easy-&-medium gate). */}
          <BandCard
            band={{ id: 'infinite', icon: 'infinity', label: 'Infinite', size: 'Procedural · endless', tint: (t) => ({ main: t.mint, deep: t.mintDeep, pale: t.mintPale }) }}
            locked={!bandUnlocked('infinite', completedByBand)}
            complete={false}
            pct={0}
            avgStars={0}
            best={null}
            started={false}
            lockLabel={unlockHint('infinite')}
            delay={140 + BANDS.length * 80}
            onPress={() => go({ screen: 'game', mode: 'infinite' })}
          />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingTop: 52, paddingBottom: 110 },
  topbar: { flexDirection: 'row', alignItems: 'center' },
  title: { fontSize: 30, fontFamily: FONT.display, textAlign: 'center', marginTop: 18 },
  sub: { fontSize: 15, textAlign: 'center', marginTop: 4, fontFamily: FONT.body },
  card: { flexDirection: 'row', alignItems: 'center', borderRadius: 26, padding: 18, paddingLeft: 24, marginBottom: 16, overflow: 'hidden' },
  edge: { position: 'absolute', left: -26, top: '50%', marginTop: -48, width: 52, height: 96, borderRadius: 999, opacity: 0.9 },
  lockRing: { width: 58, height: 58, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 22, fontFamily: FONT.display },
  cardSize: { fontSize: 14, marginTop: 0, fontFamily: FONT.bodyBold },
  cardStatus: { fontSize: 12, fontFamily: FONT.bodyBlack, marginTop: 5, letterSpacing: 0.5 },
  best: { fontSize: 12, fontFamily: FONT.bodyBold },
});
