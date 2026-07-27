import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, ScrollView, Modal, StyleSheet, TouchableOpacity, Animated, useWindowDimensions } from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  generatePuzzle,
  generateDailyChallenge,
  isSolved,
  rectStatus,
  computeStars,
  hashSeed,
  levelSpec,
  LEVELS_PER_BAND,
  type Difficulty,
  type Rect,
  type GeneratedPuzzle,
} from '@shikaku/game-engine';
import { coinsForSolve, xpForSolve, addXp, streakMultiplier } from '@shikaku/rewards';
import { saveSavedGame, clearSavedGame, loadSavedGame } from '@shikaku/storage';
import { shouldShowInterstitial, TestAdManager } from '@shikaku/ads';
import { Board, type BoardHandle } from '../Board';
import { VictoryScreen } from '../VictoryOverlay';
import { GameOverScreen } from '../GameOverOverlay';
import { Reveal } from '../anim';
import { getSoundManager, toAudioSettings } from '../audio';
import { useApp } from '../ctx';
import { Btn, ProgressRing, Doodles, fmtTime, SOFT } from '../ui';
import { FONT } from '../fonts';
import { Pulse, usePressBounce } from '../anim';
import { Icon } from '../Icon';

const MAX_LIVES = 3;
const CONTINUE_COST = 10;
const RANK_NAME: Record<string, string> = {
  easy: 'Apprentice', medium: 'Strategist', hard: 'Grandmaster',
  expert: 'Virtuoso', master: 'Logic Master', infinite: 'Endless', daily: 'Daily',
};
const ads = new TestAdManager();

export function Game({ mode, level }: { mode: Difficulty | 'daily'; level?: number }) {
  const { profile, update, store, theme, go, insets } = useApp();
  const { width } = useWindowDimensions();
  const haptics = profile.settings.hapticsEnabled;
  const sound = useMemo(() => getSoundManager(toAudioSettings(profile.settings)), [profile.settings]);

  const [seedBump, setSeedBump] = useState(0);
  const generated: GeneratedPuzzle = useMemo(() => {
    if (mode === 'daily') return generateDailyChallenge(new Date());
    // Level runs use the per-level spec so size and difficulty ramp across the
    // band's 100 levels. Endless (infinite) has no level number, so its
    // "virtual level" climbs with each solved puzzle (seedBump) and is capped at
    // the top of the band — so it gets harder the longer you play.
    const virtualLevel = level ?? Math.min(LEVELS_PER_BAND, 1 + seedBump * 4);
    const spec = levelSpec(mode, virtualLevel);
    const seed = level != null ? hashSeed(`${mode}-${level}`) : (hashSeed(mode) + seedBump * 104729) >>> 0;
    return generatePuzzle({
      rows: spec.rows,
      cols: spec.cols,
      seed,
      difficulty: mode,
      minArea: spec.minArea,
      maxArea: spec.maxArea,
      deceptionTarget: spec.deceptionTarget,
    });
  }, [mode, level, seedBump]);
  const { puzzle, solution } = generated;
  const { rows, cols, clues } = puzzle;
  const cell = Math.floor(Math.min(width - 32, 420) / cols);

  const [placed, setPlaced] = useState<Rect[]>([]);
  const [history, setHistory] = useState<Rect[][]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [solvedTime, setSolvedTime] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [lives, setLives] = useState(MAX_LIVES);
  const [gameOver, setGameOver] = useState(false);
  const [paused, setPaused] = useState(false);
  const [adKind, setAdKind] = useState<'double_coins' | 'hint' | null>(null);
  const [adClaimed, setAdClaimed] = useState(false);
  const startRef = useRef(Date.now());
  const rewarded = useRef(false);
  const restored = useRef(false);
  const boardRef = useRef<BoardHandle>(null);

  useEffect(() => {
    setPlaced([]); setHistory([]); setMistakes(0); setHintsUsed(0); setSolvedTime(null);
    setLives(MAX_LIVES); setGameOver(false);
    setPaused(false); setAdKind(null); setAdClaimed(false);
    startRef.current = Date.now(); rewarded.current = false;
  }, [puzzle.id]);

  useEffect(() => {
    void sound.resume();
  }, [sound]);

  // Live-ticking timer (pauses while the pause menu is open or once solved).
  useEffect(() => {
    if (solvedTime != null || paused || gameOver) return;
    const t = setInterval(() => setElapsed(Math.floor((Date.now() - startRef.current) / 1000)), 500);
    return () => clearInterval(t);
  }, [solvedTime, paused, gameOver, puzzle.id]);

  // The game screen now plays a calm focus bed (wired in AppProvider) instead
  // of a per-second clock tick — a ticking clock made a relaxing puzzle feel
  // tense, the opposite of what a casual game wants.

  // Restore a saved game (deterministic puzzles only).
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    void loadSavedGame(store).then((sg) => {
      if (!sg || sg.mode !== mode || (sg.level ?? null) !== (level ?? null)) return;
      setPlaced(sg.placed.map((p) => ({ ...p })));
      setMistakes(sg.mistakes);
      setHintsUsed(sg.hintsUsed);
      startRef.current = Date.now() - sg.elapsedSeconds * 1000;
    });
  }, [store, mode, level]);

  const completion = placed.reduce((a, r) => a + r.h * r.w, 0) / (rows * cols);

  // "Stuck" detector: 7s with no board change while actively playing → the
  // hint button starts glowing to nudge the player. Any move resets the clock.
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    setStuck(false);
    if (solvedTime != null || paused || gameOver) return;
    const t = setTimeout(() => setStuck(true), 7000);
    return () => clearTimeout(t);
  }, [placed, paused, solvedTime, gameOver, puzzle.id]);

  // Persist in-progress (levels + daily).
  useEffect(() => {
    if (solvedTime != null) return;
    if (mode !== 'daily' && level == null) return;
    if (placed.length === 0 && mistakes === 0 && hintsUsed === 0) return;
    void saveSavedGame(store, {
      mode, level: level ?? null, rows, cols,
      placed: placed.map((p) => ({ r: p.r, c: p.c, h: p.h, w: p.w })),
      mistakes, hintsUsed, elapsedSeconds: Math.floor((Date.now() - startRef.current) / 1000),
      savedAt: Date.now(), label: mode === 'daily' ? 'Daily Challenge' : `${cap(mode)} · Level ${level}`,
    });
  }, [placed, mistakes, hintsUsed, solvedTime, store, mode, level, rows, cols]);

  const solved = isSolved(placed, clues, rows, cols);
  useEffect(() => {
    if (!solved || rewarded.current) return;
    rewarded.current = true;
    const time = Math.floor((Date.now() - startRef.current) / 1000);
    setSolvedTime(time);
    // Victory audio is handled by VictoryOverlay (victory jingle + coin cue).
    if (haptics) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    void clearSavedGame(store);
    const stars = computeStars({ mistakes, hintsUsed, timeSeconds: time, parSeconds: rows * cols * 4 });
    const perfect = mistakes === 0 && hintsUsed === 0;
    const c = coinsForSolve({ perfect, usedHint: hintsUsed > 0, isDaily: mode === 'daily' });
    const xp = xpForSolve({ difficultyScore: puzzle.score, stars, perfect });
    const todayKey = puzzle.id.startsWith('daily-') ? puzzle.id.slice('daily-'.length) : null;
    update((p) => {
      // Streak first, so the daily bonus can be scaled by the resulting streak.
      let dailyMult = 1;
      if (todayKey && p.streak.lastDailyKey !== todayKey) {
        const prev = p.streak.lastDailyKey;
        const consecutive = prev != null && dayGap(prev, todayKey) === 1;
        p.streak.current = consecutive ? p.streak.current + 1 : 1;
        p.streak.longest = Math.max(p.streak.longest, p.streak.current);
        p.streak.lastDailyKey = todayKey;
        dailyMult = streakMultiplier(p.streak.current);
      }
      // Streak multiplier boosts only the daily-challenge bonus (PRD §17).
      const streakBonus = c.daily * (dailyMult - 1);
      p.coins += c.total + streakBonus;
      const res = addXp(p.xp, xp); p.xp = res.totalXp; p.level = res.after.level;
      p.stats.puzzlesSolved += 1;
      if (perfect) p.stats.perfectSolves += 1;
      p.stats.hintsUsed += hintsUsed;
      p.stats.totalTimeSeconds += time;
      p.stats.bestTimeSeconds = p.stats.bestTimeSeconds == null ? time : Math.min(p.stats.bestTimeSeconds, time);
      const levelId = mode !== 'daily' && level != null ? `${mode}-${level}` : puzzle.id;
      p.starsByLevel[levelId] = Math.max(p.starsByLevel[levelId] ?? 0, stars);
      p.bestTimeByLevel[levelId] = p.bestTimeByLevel[levelId] == null ? time : Math.min(p.bestTimeByLevel[levelId]!, time);
      if (mode !== 'daily' && level != null) {
        const arr = (p.completedLevels[mode] ??= []);
        if (!arr.includes(levelId)) arr.push(levelId);
      }
    });
  }, [solved]); // eslint-disable-line react-hooks/exhaustive-deps

  function commit(next: Rect[], added: Rect | null) {
    // Rejected move: the Board returns the SAME array reference (with added=null)
    // when a draw is disallowed — e.g. it would overlap a CORRECT or locked
    // rectangle. Give a soft "not allowed" cue, don't record an undo step or a
    // mistake.
    if (next === placed && added == null) {
      sound.play('undo');
      if (haptics) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid);
      return;
    }
    setHistory((h) => [...h, placed]);
    setPlaced(next);
    if (added) {
      if (rectStatus(added, clues).valid) {
        sound.play('correct');
        if (haptics) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } else {
        setMistakes((m) => m + 1);
        setLives((l) => {
          const next = Math.max(0, l - 1);
          if (next === 0) setGameOver(true);
          return next;
        });
        sound.play('wrong');
        if (haptics) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
    }
  }
  function undo() {
    setHistory((h) => { if (!h.length) return h; setPlaced(h[h.length - 1]!); return h.slice(0, -1); });
    sound.play('undo');
  }
  /** Restart the current puzzle: clear the board, mistakes, hints, lives and the timer. */
  function restart() {
    setPlaced([]); setHistory([]); setMistakes(0); setHintsUsed(0); setElapsed(0);
    setLives(MAX_LIVES); setGameOver(false);
    startRef.current = Date.now();
    sound.play('retry');
    if (haptics) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }
  /** Revive after game over — keep the board, grant one more life. */
  function continueGame() {
    setLives(1);
    setGameOver(false);
    sound.play('correct');
    if (haptics) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }
  function continueWithCoins() {
    if (profile.coins < CONTINUE_COST) return;
    update((p) => void (p.coins -= CONTINUE_COST));
    continueGame();
  }
  async function continueWithAd() {
    const ok = await ads.showRewarded('extra_life');
    if (ok) continueGame();
  }
  function revealHint() {
    const t = solution.find((s) => !placed.some((p) => p.r === s.r && p.c === s.c && p.h === s.h && p.w === s.w));
    if (!t) return;
    const rect: Rect = { r: t.r, c: t.c, h: t.h, w: t.w };
    setHistory((h) => [...h, placed]);
    setPlaced((cur) => [...cur.filter((p) => !overlaps(p, rect)), rect]);
    setHintsUsed((n) => n + 1);
    sound.play('hint');
  }
  function hint() {
    if (solvedTime != null) return;
    if (profile.hints > 0) { update((p) => void (p.hints -= 1)); revealHint(); }
    else setAdKind('hint');
  }
  async function nextLevel() {
    if (shouldShowInterstitial(profile.stats.puzzlesSolved)) await ads.showInterstitial();
    if (level != null) go({ screen: 'game', mode, level: level + 1 });
    else setSeedBump((n) => n + 1);
  }
  function replay() {
    setPlaced([]); setHistory([]); setMistakes(0); setHintsUsed(0);
    setSolvedTime(null); setElapsed(0); setAdKind(null); setAdClaimed(false);
    setLives(MAX_LIVES); setGameOver(false);
    startRef.current = Date.now(); rewarded.current = false;
    if (level == null) setSeedBump((n) => n + 1);
    sound.play('retry');
  }

  const stars = solvedTime != null ? computeStars({ mistakes, hintsUsed, timeSeconds: solvedTime, parSeconds: rows * cols * 4 }) : 0;
  const perfect = mistakes === 0 && hintsUsed === 0;
  const rawBreakdown = coinsForSolve({ perfect, usedHint: hintsUsed > 0, isDaily: mode === 'daily' });
  // Reflect the streak-boosted daily bonus the reward path actually granted, so
  // the coins shown on the victory card match the profile balance change.
  const dailyMultShown = mode === 'daily' ? streakMultiplier(profile.streak.current) : 1;
  const coinBreakdown = {
    ...rawBreakdown,
    total: rawBreakdown.total + rawBreakdown.daily * (dailyMultShown - 1),
  };
  const xpGain = xpForSolve({ difficultyScore: puzzle.score, stars, perfect });
  const xpBarPct = Math.min(100, Math.round(((profile.xp % 1000) / 1000) * 100));
  const score = adClaimed ? coinBreakdown.total * 2 : coinBreakdown.total;
  const ratingLabel = perfect ? 'PERFECT!' : stars >= 3 ? 'EXCELLENT!' : stars === 2 ? 'GREAT!' : 'COMPLETE!';
  const nextLevelLabel = level != null ? `Next Level (${level + 1})` : 'Next Puzzle';

  const liveTime = solvedTime ?? elapsed;
  const rank = RANK_NAME[mode] ?? 'Player';
  // "LEVEL" badge reflects THIS puzzle: the numbered level for a band run, or a
  // glyph for the level-less modes (daily / endless).
  const isDaily = mode === 'daily';
  const isEndless = mode === 'infinite';
  const levelBadge = isDaily ? '★' : isEndless ? '∞' : String(level ?? 1);
  const levelCaption = isDaily ? 'DAILY' : isEndless ? 'ENDLESS' : 'LEVEL';
  const levelRingValue = isDaily || isEndless ? 1 : ((level ?? 1) % LEVELS_PER_BAND) / LEVELS_PER_BAND;
  // Circular timer progress vs. par (3★ pace) — mint → amber → coral as it fills.
  const parSeconds = rows * cols * 4;
  const timePct = Math.min(1, liveTime / parSeconds);
  const timeColor = timePct < 0.5 ? theme.mint : timePct < 0.85 ? theme.primary : theme.coral;

  // Victory / Game Over are full screens now — they replace the board entirely.
  if (solvedTime != null) {
    return (
      <>
        <VictoryScreen
          theme={theme}
          stars={stars}
          score={score}
          xp={xpGain}
          timeText={fmtTime(solvedTime)}
          mistakes={mistakes}
          hintsUsed={hintsUsed}
          timeSeconds={solvedTime}
          parSeconds={rows * cols * 4}
          mode={mode}
          coinGain={coinBreakdown.total}
          nextLabel={nextLevelLabel}
          isDaily={mode === 'daily'}
          adClaimed={adClaimed}
          onNext={nextLevel}
          onHome={() => go({ screen: 'home' })}
          onReplay={replay}
          onWatchAd={() => setAdKind('double_coins')}
          playSound={(k) => sound.play(k as Parameters<typeof sound.play>[0])}
          onStarHaptic={() => haptics && void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)}
        />
        {/* Rewarded ad sheet (double coins) still slides over the victory screen */}
        <Modal transparent visible={!!adKind} animationType="slide" onRequestClose={() => setAdKind(null)}>
          <View style={[styles.overlay, { justifyContent: 'flex-end' }]}>
            <View style={[styles.sheet, { backgroundColor: theme.card }]}>
              <View style={[styles.grip, { backgroundColor: theme.gridLine }]} />
              <View style={{ alignItems: 'center', marginVertical: 8 }}>
                <View style={[styles.sheetGlyph, { backgroundColor: theme.primaryPale }]}>
                  <Icon name="coins" size={26} color={theme.gold} />
                </View>
              </View>
              <Text style={[styles.modalTitle, { color: theme.ink }]}>Double Your Gold</Text>
              <Text style={{ color: theme.muted, textAlign: 'center', marginTop: 6, marginBottom: 14, fontFamily: FONT.body }}>
                Watch a short video to earn +{coinBreakdown.total} coins.
              </Text>
              <View style={{ gap: 10 }}>
                <Btn
                  theme={theme}
                  variant="primary"
                  onPress={async () => {
                    const ok = await ads.showRewarded('double_coins');
                    setAdKind(null);
                    if (!ok) return;
                    update((p) => void (p.coins += coinBreakdown.total));
                    setAdClaimed(true);
                  }}
                >
                  Watch Ad
                </Btn>
                <Btn theme={theme} variant="ghost" onPress={() => setAdKind(null)}>No Thanks</Btn>
              </View>
            </View>
          </View>
        </Modal>
      </>
    );
  }

  if (gameOver) {
    return (
      <GameOverScreen
        theme={theme}
        mistakes={mistakes}
        coins={profile.coins}
        cost={CONTINUE_COST}
        onCoins={continueWithCoins}
        onAd={continueWithAd}
        onRetry={restart}
        onQuit={() => go({ screen: 'home' })}
        playSound={(k) => sound.play(k as Parameters<typeof sound.play>[0])}
        onHaptic={() => haptics && void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)}
      />
    );
  }

  return (
    <View style={{ flex: 1 }}>
    <Doodles theme={theme} animate={!profile.settings.reducedMotion} />
    <ScrollView contentContainerStyle={[styles.page, { paddingTop: 16 + insets.top, paddingBottom: 24 + insets.bottom }]}>
      {/* Header — mirrors under Left-Hand Mode so the menu/pause controls fall
          under a left thumb (matching the mirrored toolbar below). */}
      <View style={[styles.header, profile.settings.leftHandMode && { flexDirection: 'row-reverse' }]}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Menu" onPress={() => setPaused(true)} style={[styles.roundBtn, { backgroundColor: theme.card }, SOFT]}>
          <Icon name="menu" size={22} color={theme.ink} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: profile.settings.leftHandMode ? 0 : 12, marginRight: profile.settings.leftHandMode ? 12 : 0 }}>
          <Text style={[styles.brand, { color: theme.ink }, profile.settings.leftHandMode && { textAlign: 'right' }]} numberOfLines={1}>Shikaku</Text>
          <Text style={[styles.brandSub, { color: theme.muted }, profile.settings.leftHandMode && { textAlign: 'right' }]}>
            {mode === 'daily' ? 'DAILY' : cap(mode).toUpperCase()} · {rows}×{cols}
          </Text>
        </View>
        <View style={[styles.timerChip, { backgroundColor: theme.card }, SOFT]}>
          <ProgressRing value={timePct} size={30} stroke={3.5} color={timeColor} track={theme.gridLine}>
            <Icon name="clock" size={13} color={theme.muted} />
          </ProgressRing>
          <Text style={{ color: theme.ink, fontFamily: FONT.display, fontSize: 16 }}>{fmtTime(liveTime)}</Text>
        </View>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Pause" onPress={() => setPaused(true)} style={[styles.roundBtn, { backgroundColor: theme.card, marginLeft: 8 }, SOFT]}>
          <Icon name="pause" size={19} color={theme.ink} fill />
        </TouchableOpacity>
      </View>

      {/* Level progress + hints — shows THIS puzzle's level number and its
          difficulty rank (not the player's global XP level). */}
      <View style={styles.info}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <ProgressRing value={levelRingValue} size={50} stroke={5} color={theme.lavender} track={theme.lavenderPale}>
            <Text style={{ color: theme.ink, fontFamily: FONT.display, fontSize: 15 }}>{levelBadge}</Text>
          </ProgressRing>
          <View>
            <Text style={[styles.infoLabel, { color: theme.muted }]}>{levelCaption}</Text>
            <Text style={[styles.infoValue, { color: theme.ink }]}>{rank}</Text>
          </View>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={[styles.infoLabel, { color: theme.muted }]}>LIVES</Text>
          <View style={{ flexDirection: 'row', gap: 5, marginTop: 6, alignItems: 'center' }}>
            {Array.from({ length: MAX_LIVES }, (_, i) => (
              <Icon key={i} name="heart" size={21} color={i < lives ? theme.coral : theme.gridLine} fill={i < lives} />
            ))}
          </View>
        </View>
      </View>

      {/* Board */}
      <View style={{ alignItems: 'center', marginTop: 40 }}>
        <Board
          ref={boardRef}
          {...{ rows, cols, clues, placed, cell, solved, theme }}
          colorblind={profile.settings.colorblindMode}
          onChange={commit}
          onZoom={setZoomLevel}
          onUi={() => haptics && void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
        />
      </View>

      {/* Instruction banner — becomes pan/zoom help while zoomed in. */}
      <View style={[styles.banner, { backgroundColor: zoomLevel > 1 ? theme.skyPale : theme.card }, SOFT]}>
        <Icon name={zoomLevel > 1 ? 'zoom' : 'undo'} size={17} color={zoomLevel > 1 ? theme.skyDeep : theme.muted} />
        <Text style={{ color: zoomLevel > 1 ? theme.skyDeep : theme.muted, fontFamily: FONT.bodyBlack, fontSize: 12, letterSpacing: 0.5 }}>
          {zoomLevel > 1 ? 'TWO FINGERS TO MOVE · DOUBLE-TAP TO RESET' : 'DRAG TO DRAW · TAP TO REMOVE'}
        </Text>
      </View>

      {/* Push the toolbar to the bottom */}
      <View style={{ flex: 1, minHeight: 16 }} />

      {/* Toolbar — UNDO · HINT (center, glowing) · RESTART.
          Left-hand mode mirrors the row so the primary controls fall under a
          left thumb. */}
      <View style={[styles.controls, profile.settings.leftHandMode && { flexDirection: 'row-reverse' }]}>
        <Ctrl theme={theme} icon="undo" label="UNDO" main={theme.sky} deep={theme.skyDeep} tilt={-4} onPress={undo} disabled={!history.length || !!solvedTime} />
        <Ctrl theme={theme} icon="bulb" label="HINT" main={theme.primary} deep={theme.primaryDeep} glow={stuck} badge={profile.hints} onPress={hint} disabled={!!solvedTime} />
        <Ctrl theme={theme} icon="retry" label="RESTART" main={theme.coral} deep={theme.coralDeep} tilt={4} onPress={restart} disabled={!!solvedTime} />
      </View>

      {/* Pause */}
      <Modal transparent visible={paused} animationType="fade" onRequestClose={() => setPaused(false)}>
        <View style={styles.overlay}>
          {paused && (
          <Reveal from={28} style={{ width: '100%', alignItems: 'center' }}>
          <View style={[styles.modal, { backgroundColor: theme.card }]}>
            <View style={[styles.grip, { backgroundColor: theme.gridLine }]} />
            <Text style={[styles.modalTitle, { color: theme.ink, fontSize: 26 }]}>Paused</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 8 }}>
              <View style={{ backgroundColor: theme.primaryPale, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 }}>
                <Text style={{ color: theme.accent, fontFamily: FONT.bodyBlack, fontSize: 12 }}>{cap(mode).toUpperCase()}</Text>
              </View>
              <Text style={{ color: theme.muted, fontFamily: FONT.bodyBold }}>{rows}×{cols} Grid</Text>
            </View>

            <View style={{ backgroundColor: theme.bg, borderRadius: 20, padding: 16, marginTop: 18 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 }}>
                <Text style={{ color: theme.muted, fontFamily: FONT.bodyBlack, letterSpacing: 1, fontSize: 12 }}>PUZZLE PROGRESS</Text>
                <Text style={{ color: theme.mintDeep, fontFamily: FONT.bodyBlack, fontSize: 12 }}>{Math.round(completion * 100)}%</Text>
              </View>
              <View style={{ height: 8, borderRadius: 999, backgroundColor: theme.mintPale, overflow: 'hidden' }}>
                <View style={{ height: '100%', width: `${Math.round(completion * 100)}%`, backgroundColor: theme.mint, borderRadius: 999 }} />
              </View>
            </View>

            <View style={{ gap: 12, marginTop: 18 }}>
              <Btn theme={theme} variant="primary" icon="play" onPress={() => setPaused(false)}>Resume</Btn>
              <Btn theme={theme} icon="retry" onPress={() => { setPlaced([]); setPaused(false); }}>Restart Level</Btn>
              <Btn theme={theme} variant="coral" icon="exit" onPress={() => go({ screen: 'home' })}>Exit Game</Btn>
              <Btn theme={theme} variant="ghost" icon="settings" onPress={() => go({ screen: 'settings' })}>Settings</Btn>
            </View>
            <Text style={{ color: theme.muted, textAlign: 'center', fontStyle: 'italic', marginTop: 18, fontSize: 13, fontFamily: FONT.body }}>
              &quot;Shikaku challenges the mind to see shapes within the numbers.&quot;
            </Text>
          </View>
          </Reveal>
          )}
        </View>
      </Modal>

      {/* Rewarded ad sheet (out-of-hints during play) */}
      <Modal transparent visible={!!adKind} animationType="slide" onRequestClose={() => setAdKind(null)}>
        <View style={[styles.overlay, { justifyContent: 'flex-end' }]}>
          <View style={[styles.sheet, { backgroundColor: theme.card }]}>
            <View style={[styles.grip, { backgroundColor: theme.gridLine }]} />
            <View style={{ alignItems: 'center', marginVertical: 8 }}>
              <View style={[styles.sheetGlyph, { backgroundColor: theme.primaryPale }]}>
                <Icon name={adKind === 'hint' ? 'bulb' : 'coins'} size={26} color={adKind === 'hint' ? theme.accent : theme.gold} />
              </View>
            </View>
            <Text style={[styles.modalTitle, { color: theme.ink }]}>
              {adKind === 'hint' ? 'Out of Hints' : 'Double Your Gold'}
            </Text>
            <Text style={{ color: theme.muted, textAlign: 'center', marginTop: 6, marginBottom: 14, fontFamily: FONT.body }}>
              {adKind === 'hint' ? 'Watch a short video to earn a hint token.' : `Watch a short video to earn +${coinBreakdown.total} coins.`}
            </Text>
            <View style={{ gap: 10 }}>
              <Btn
                theme={theme}
                variant="primary"
                onPress={async () => {
                  const kind = adKind;
                  const ok = await ads.showRewarded(kind === 'hint' ? 'extra_hint' : 'double_coins');
                  setAdKind(null);
                  if (!ok) return;
                  if (kind === 'double_coins') { update((p) => void (p.coins += coinBreakdown.total)); setAdClaimed(true); }
                  else { update((p) => void (p.hints += 1)); revealHint(); }
                }}
              >
                Watch Ad
              </Btn>
              <Btn theme={theme} variant="ghost" onPress={() => setAdKind(null)}>No Thanks</Btn>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
    </View>
  );
}

function Ctrl({
  theme,
  icon,
  label,
  onPress,
  disabled,
  main,
  deep,
  tilt = 0,
  glow,
  badge,
}: {
  theme: import('../theme').NativeTheme;
  icon: string;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** Saturated candy fill. */
  main: string;
  /** Darker shade for the 3D bottom lip + label. */
  deep: string;
  /** Static hand-placed rotation (deg) so the row feels handcrafted. */
  tilt?: number;
  /** Halo pulse behind the button — reserved for "the player is stuck" moments. */
  glow?: boolean;
  badge?: number;
}) {
  const { transform, onPressIn, onPressOut } = usePressBounce(0.8);
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      disabled={disabled}
      activeOpacity={1}
      style={{ alignItems: 'center', gap: 8, flex: 1 }}
    >
      <View style={{ alignItems: 'center', justifyContent: 'center' }}>
        {glow && !disabled && (
          <Pulse peak={1.45} duration={1200} style={{ position: 'absolute' }}>
            <View style={{ width: 58, height: 58, borderRadius: 999, backgroundColor: main, opacity: 0.4 }} />
          </Pulse>
        )}
        <Animated.View style={{ transform }}>
          <View
            style={[
              styles.ctrlBtn,
              {
                backgroundColor: disabled ? theme.gridLine : main,
                borderBottomColor: disabled ? theme.gridLine : deep,
                transform: [{ rotate: `${tilt}deg` }],
              },
              !disabled && SOFT,
            ]}
          >
            {!disabled && <View style={styles.ctrlGloss} />}
            <Icon name={icon} size={26} color={disabled ? theme.muted : '#FFFFFF'} fill={!disabled && icon === 'bulb'} />
            {badge != null && (
              <View style={[styles.ctrlBadge, { backgroundColor: badge > 0 ? theme.coral : theme.muted, borderColor: '#FFFFFF' }]}>
                <Text style={{ color: '#FFFFFF', fontSize: 10, fontFamily: FONT.bodyBlack }}>{badge}</Text>
              </View>
            )}
          </View>
        </Animated.View>
      </View>
      <View style={[styles.ctrlLabel, { backgroundColor: theme.card }, !disabled && SOFT]}>
        <Text style={{ color: disabled ? theme.muted : deep, fontSize: 11, fontFamily: FONT.bodyBlack, letterSpacing: 0.5 }}>{label}</Text>
      </View>
    </TouchableOpacity>
  );
}

function overlaps(a: Rect, b: Rect) { return a.c < b.c + b.w && a.c + a.w > b.c && a.r < b.r + b.h && a.r + a.h > b.r; }
function cap(s: string) { return s[0]!.toUpperCase() + s.slice(1); }
function dayGap(a: string, b: string) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86_400_000); }

const styles = StyleSheet.create({
  page: { padding: 16, paddingTop: 50, paddingBottom: 60, flexGrow: 1 },
  header: { flexDirection: 'row', alignItems: 'center' },
  roundBtn: { width: 44, height: 44, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  brand: { fontSize: 21, fontFamily: FONT.display },
  brandSub: { fontSize: 11, fontFamily: FONT.bodyBlack, letterSpacing: 2, marginTop: -2 },
  timerChip: { flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: 999, paddingVertical: 6, paddingLeft: 7, paddingRight: 13 },
  info: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 20 },
  infoLabel: { fontSize: 11, fontFamily: FONT.bodyBlack, letterSpacing: 1.5 },
  infoValue: { fontSize: 17, fontFamily: FONT.displayBold, marginTop: 0 },
  banner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderRadius: 999, paddingVertical: 15, marginTop: 18 },
  controls: { flexDirection: 'row', marginTop: 16 },
  ctrlBtn: { width: 68, height: 62, borderRadius: 24, borderBottomWidth: 5, alignItems: 'center', justifyContent: 'center' },
  ctrlGloss: { position: 'absolute', top: 6, left: 13, right: 13, height: 12, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.35)' },
  ctrlLabel: { borderRadius: 999, paddingHorizontal: 11, paddingVertical: 3 },
  ctrlBadge: { position: 'absolute', top: -8, right: -8, minWidth: 21, height: 21, paddingHorizontal: 5, borderRadius: 999, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  overlay: { flex: 1, backgroundColor: 'rgba(58,47,26,0.45)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  modal: { borderRadius: 30, padding: 24, width: '100%', maxWidth: 380 },
  sheet: { borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 22, paddingBottom: 34, width: '100%' },
  grip: { width: 44, height: 5, borderRadius: 999, alignSelf: 'center', marginBottom: 6 },
  sheetGlyph: { width: 56, height: 56, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  modalTitle: { fontSize: 20, fontFamily: FONT.display, textAlign: 'center' },
});
