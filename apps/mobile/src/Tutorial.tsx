import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Animated, Easing, TouchableOpacity, StyleSheet, Dimensions, PanResponder } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Btn } from './ui';
import { Reveal, Pop } from './anim';
import { Icon } from './Icon';
import type { NativeTheme } from './theme';
import { FONT } from './fonts';

const { width: W } = Dimensions.get('window');
const CELL = Math.min(48, Math.floor((W - 96) / 4));
const N = 4;

/* ------------------------------------------------------------------ */
/* Shared mini-grid primitives                                         */
/* ------------------------------------------------------------------ */

function GridBoard({ theme, children }: { theme: NativeTheme; children?: React.ReactNode }) {
  const cells = [];
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      cells.push(
        <View
          key={`${r}-${c}`}
          style={{
            position: 'absolute',
            left: c * CELL,
            top: r * CELL,
            width: CELL,
            height: CELL,
            borderWidth: 0.5,
            borderColor: theme.gridLine,
          }}
        />,
      );
    }
  }
  return (
    <View style={{ width: N * CELL, height: N * CELL, borderWidth: 1.5, borderColor: theme.gridLine, borderRadius: 8, backgroundColor: theme.bg }}>
      {cells}
      {children}
    </View>
  );
}

function Clue({ theme, r, c, n }: { theme: NativeTheme; r: number; c: number; n: number | string }) {
  return (
    <View style={{ position: 'absolute', left: c * CELL, top: r * CELL, width: CELL, height: CELL, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: theme.ink, fontFamily: FONT.display, fontSize: 18 }}>{n}</Text>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Demo 1 — the grid & clues (numbers pop in)                          */
/* ------------------------------------------------------------------ */

function CluesDemo({ theme }: { theme: NativeTheme }) {
  const clues: Array<[number, number, number]> = [
    [0, 0, 4],
    [0, 3, 2],
    [2, 0, 4],
    [3, 3, 3],
  ];
  return (
    <GridBoard theme={theme}>
      {clues.map(([r, c, n], i) => (
        <Pop key={i} delay={300 + i * 240} style={{ position: 'absolute', left: c * CELL, top: r * CELL }}>
          <View style={{ width: CELL, height: CELL, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: theme.ink, fontFamily: FONT.display, fontSize: 18 }}>{n}</Text>
          </View>
        </Pop>
      ))}
    </GridBoard>
  );
}

/* ------------------------------------------------------------------ */
/* Demo 2 — number = area (a rectangle grows to cover N cells)         */
/* ------------------------------------------------------------------ */

function AreaDemo({ theme }: { theme: NativeTheme }) {
  const prog = useRef(new Animated.Value(0)).current; // 0..1 draw progress
  const [count, setCount] = useState(1);

  useEffect(() => {
    const id = prog.addListener(({ value }) => setCount(1 + Math.round(value * 2)));
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(500),
        Animated.timing(prog, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }),
        Animated.delay(1100),
        Animated.timing(prog, { toValue: 0, duration: 300, easing: Easing.out(Easing.quad), useNativeDriver: false }),
        Animated.delay(300),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
      prog.removeAllListeners();
    };
  }, [prog]);

  // Rectangle anchored at row 1, col 0, growing from 1 → 3 cells wide.
  const rectW = prog.interpolate({ inputRange: [0, 1], outputRange: [CELL - 4, 3 * CELL - 4] });
  const fingerX = prog.interpolate({ inputRange: [0, 1], outputRange: [CELL / 2, 2 * CELL + CELL / 2] });

  return (
    <GridBoard theme={theme}>
      <Animated.View
        style={{
          position: 'absolute',
          left: 0 * CELL + 2,
          top: 1 * CELL + 2,
          width: rectW,
          height: CELL - 4,
          borderRadius: 7,
          borderWidth: 2,
          borderColor: theme.accent,
          backgroundColor: theme.accent + '30',
        }}
      />
      <Clue theme={theme} r={1} c={0} n={3} />
      {/* live area counter */}
      <View style={{ position: 'absolute', left: 0, right: 0, top: -30, alignItems: 'center' }}>
        <Text style={{ color: theme.accent, fontFamily: FONT.display, fontSize: 15 }}>{count} of 3 cells</Text>
      </View>
      {/* dragging finger */}
      <Animated.View style={{ position: 'absolute', top: 1 * CELL + CELL * 0.5, transform: [{ translateX: fingerX }] }}><Icon name="pointer" size={26} color={theme.ink} /></Animated.View>
    </GridBoard>
  );
}

/* ------------------------------------------------------------------ */
/* Demo 3 — fill the whole grid, no overlaps (rects tile in sequence)  */
/* ------------------------------------------------------------------ */

const TILING: Array<{ r: number; c: number; w: number; h: number; n: number; color: (t: NativeTheme) => string }> = [
  { r: 0, c: 0, w: 2, h: 2, n: 4, color: (t) => t.mint },
  { r: 0, c: 2, w: 2, h: 1, n: 2, color: (t) => t.sky },
  { r: 1, c: 2, w: 2, h: 1, n: 2, color: (t) => t.primary },
  { r: 2, c: 0, w: 4, h: 1, n: 4, color: (t) => t.lavender },
  { r: 3, c: 0, w: 4, h: 1, n: 4, color: (t) => t.coral },
];

function FillDemo({ theme }: { theme: NativeTheme }) {
  const vals = useRef(TILING.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    const build = () =>
      Animated.stagger(
        420,
        vals.map((v) => Animated.spring(v, { toValue: 1, friction: 6, tension: 90, useNativeDriver: true })),
      );
    const reset = () => Animated.parallel(vals.map((v) => Animated.timing(v, { toValue: 0, duration: 250, useNativeDriver: true })));
    const loop = Animated.loop(Animated.sequence([Animated.delay(400), build(), Animated.delay(1400), reset(), Animated.delay(300)]));
    loop.start();
    return () => loop.stop();
  }, [vals]);

  return (
    <GridBoard theme={theme}>
      {TILING.map((t, i) => {
        const v = vals[i]!;
        const col = t.color(theme);
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              left: t.c * CELL + 2,
              top: t.r * CELL + 2,
              width: t.w * CELL - 4,
              height: t.h * CELL - 4,
              borderRadius: 7,
              borderWidth: 2,
              borderColor: col,
              backgroundColor: col + '33',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: v,
              transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }],
            }}
          >
            <Text style={{ color: theme.ink, fontFamily: FONT.display, fontSize: 16 }}>{t.n}</Text>
          </Animated.View>
        );
      })}
    </GridBoard>
  );
}

/* ------------------------------------------------------------------ */
/* Interactive practice — watch a demo, then draw it yourself          */
/* ------------------------------------------------------------------ */

const P_COLS = 4;
const P_ROWS = 3;
const PCELL = Math.min(66, Math.floor((Math.min(W, 380) - 84) / P_COLS));

type Target = { r: number; c: number; w: number; h: number; n: number; color: (t: NativeTheme) => string };
const TARGETS: Target[] = [
  { r: 0, c: 0, w: 2, h: 2, n: 4, color: (t) => t.mint },
  { r: 0, c: 2, w: 2, h: 2, n: 4, color: (t) => t.sky },
  { r: 2, c: 0, w: 4, h: 1, n: 4, color: (t) => t.primary },
];
const PRAISE = ['Good!', 'Great!', 'Excellent — you’re ready!'];

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function PracticeGrid({ theme, onComplete }: { theme: NativeTheme; onComplete: () => void }) {
  const [phase, setPhase] = useState<'demo' | 'play'>('demo');
  const [idx, setIdx] = useState(0); // current target to draw
  const idxRef = useRef(0);
  const phaseRef = useRef<'demo' | 'play'>('demo');
  const [preview, setPreview] = useState<{ r: number; c: number; w: number; h: number } | null>(null);
  const [praise, setPraise] = useState<string | null>(null);
  const anchor = useRef<{ r: number; c: number }>({ r: 0, c: 0 });

  // demo ghost animation values
  const demoProg = useRef(new Animated.Value(0)).current;
  const demoOpacity = useRef(new Animated.Value(0)).current;
  const shake = useRef(new Animated.Value(0)).current;

  const setIdxSynced = (v: number) => { idxRef.current = v; setIdx(v); };
  const setPhaseSynced = (v: 'demo' | 'play') => { phaseRef.current = v; setPhase(v); };

  // Play the drag demo for the first rectangle once, then hand control over.
  useEffect(() => {
    const seq = Animated.sequence([
      Animated.delay(500),
      Animated.timing(demoOpacity, { toValue: 1, duration: 250, useNativeDriver: false }),
      Animated.timing(demoProg, { toValue: 1, duration: 1500, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }),
      Animated.delay(600),
      Animated.timing(demoOpacity, { toValue: 0, duration: 300, useNativeDriver: false }),
    ]);
    seq.start(() => setPhaseSynced('play'));
    return () => seq.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toCell = (lx: number, ly: number) => ({
    c: clamp(Math.floor(lx / PCELL), 0, P_COLS - 1),
    r: clamp(Math.floor(ly / PCELL), 0, P_ROWS - 1),
  });
  const rectFrom = (a: { r: number; c: number }, b: { r: number; c: number }) => ({
    r: Math.min(a.r, b.r),
    c: Math.min(a.c, b.c),
    h: Math.abs(a.r - b.r) + 1,
    w: Math.abs(a.c - b.c) + 1,
  });

  const buzz = (style: Haptics.ImpactFeedbackStyle) => void Haptics.impactAsync(style).catch(() => {});

  const validate = () => {
    const p = previewRef.current;
    const t = TARGETS[idxRef.current];
    setPreview(null);
    if (!p || !t) return;
    if (p.r === t.r && p.c === t.c && p.w === t.w && p.h === t.h) {
      // correct!
      buzz(Haptics.ImpactFeedbackStyle.Medium);
      const next = idxRef.current + 1;
      setPraise(PRAISE[idxRef.current] ?? 'Nice!');
      setTimeout(() => setPraise(null), 1400);
      if (next >= TARGETS.length) {
        setIdxSynced(next);
        setTimeout(onComplete, 600);
      } else {
        setIdxSynced(next);
      }
    } else {
      // wrong — gentle shake, no penalty
      buzz(Haptics.ImpactFeedbackStyle.Light);
      Animated.sequence([
        Animated.timing(shake, { toValue: 1, duration: 60, useNativeDriver: true }),
        Animated.timing(shake, { toValue: -1, duration: 60, useNativeDriver: true }),
        Animated.timing(shake, { toValue: 0, duration: 60, useNativeDriver: true }),
      ]).start();
    }
  };

  // keep a ref of preview for the release handler (avoids stale closure)
  const previewRef = useRef(preview);
  previewRef.current = preview;

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => phaseRef.current === 'play' && idxRef.current < TARGETS.length,
      onMoveShouldSetPanResponder: () => phaseRef.current === 'play' && idxRef.current < TARGETS.length,
      onPanResponderGrant: (e) => {
        const cell = toCell(e.nativeEvent.locationX, e.nativeEvent.locationY);
        anchor.current = cell;
        setPreview({ r: cell.r, c: cell.c, w: 1, h: 1 });
      },
      onPanResponderMove: (e) => {
        const cell = toCell(e.nativeEvent.locationX, e.nativeEvent.locationY);
        setPreview(rectFrom(anchor.current, cell));
      },
      onPanResponderRelease: validate,
      onPanResponderTerminate: validate,
    }),
  ).current;

  const target = TARGETS[idx];
  const demoRect = TARGETS[0]!;
  // demo ghost geometry (grows from the clue cell to cover the 2x2)
  const gW = demoProg.interpolate({ inputRange: [0, 1], outputRange: [PCELL - 6, demoRect.w * PCELL - 6] });
  const gH = demoProg.interpolate({ inputRange: [0, 1], outputRange: [PCELL - 6, demoRect.h * PCELL - 6] });
  const fingerX = demoProg.interpolate({ inputRange: [0, 1], outputRange: [PCELL * 0.5, (demoRect.w - 0.4) * PCELL] });
  const fingerY = demoProg.interpolate({ inputRange: [0, 1], outputRange: [PCELL * 0.5, (demoRect.h - 0.4) * PCELL] });
  const shakeX = shake.interpolate({ inputRange: [-1, 1], outputRange: [-8, 8] });

  return (
    <View style={{ alignItems: 'center' }}>
      {/* praise / instruction banner */}
      <View style={{ height: 30, justifyContent: 'center', marginBottom: 8 }}>
        {praise ? (
          <Pop>
            <Text style={{ color: theme.limeDeep, fontFamily: FONT.display, fontSize: 20 }}>✓ {praise}</Text>
          </Pop>
        ) : (
          <Text style={{ color: theme.muted, fontFamily: FONT.bodyHeavy, fontSize: 14 }}>
            {phase === 'demo' ? 'Watch…' : idx >= TARGETS.length ? 'All done!' : `Draw the ${target?.n}-cell rectangle`}
          </Text>
        )}
      </View>

      <Animated.View
        {...pan.panHandlers}
        style={{
          width: P_COLS * PCELL,
          height: P_ROWS * PCELL,
          borderWidth: 1.5,
          borderColor: theme.gridLine,
          borderRadius: 8,
          backgroundColor: theme.bg,
          transform: [{ translateX: shakeX }],
        }}
      >
        {/* Decorative layer — pointerEvents none so the grid itself is always
            the touch target and locationX/Y stay grid-relative (not child-relative). */}
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
        {/* grid cells */}
        {Array.from({ length: P_ROWS }).map((_, r) =>
          Array.from({ length: P_COLS }).map((__, c) => (
            <View key={`${r}-${c}`} style={{ position: 'absolute', left: c * PCELL, top: r * PCELL, width: PCELL, height: PCELL, borderWidth: 0.5, borderColor: theme.gridLine }} />
          )),
        )}

        {/* already-placed rectangles */}
        {TARGETS.slice(0, idx).map((t, i) => {
          const col = t.color(theme);
          return (
            <View key={`placed-${i}`} style={{ position: 'absolute', left: t.c * PCELL + 3, top: t.r * PCELL + 3, width: t.w * PCELL - 6, height: t.h * PCELL - 6, borderRadius: 7, borderWidth: 2, borderColor: col, backgroundColor: col + '40', alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: theme.ink, fontFamily: FONT.display, fontSize: 16 }}>{t.n}</Text>
            </View>
          );
        })}

        {/* highlight of the current target (where to draw) */}
        {phase === 'play' && target && (
          <View style={{ position: 'absolute', left: target.c * PCELL + 2, top: target.r * PCELL + 2, width: target.w * PCELL - 4, height: target.h * PCELL - 4, borderRadius: 8, borderWidth: 2, borderColor: theme.accent, borderStyle: 'dashed', opacity: 0.55 }} />
        )}

        {/* clue numbers for unplaced targets */}
        {TARGETS.map((t, i) =>
          i >= idx ? (
            <View key={`clue-${i}`} style={{ position: 'absolute', left: t.c * PCELL, top: t.r * PCELL, width: PCELL, height: PCELL, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: theme.ink, fontFamily: FONT.display, fontSize: 18 }}>{t.n}</Text>
            </View>
          ) : null,
        )}

        {/* live drag preview */}
        {preview && (
          <View style={{ position: 'absolute', left: preview.c * PCELL + 2, top: preview.r * PCELL + 2, width: preview.w * PCELL - 4, height: preview.h * PCELL - 4, borderRadius: 7, borderWidth: 2, borderColor: theme.accent, backgroundColor: theme.accent + '33' }} />
        )}

        {/* demo ghost rectangle + finger */}
        <Animated.View pointerEvents="none" style={{ position: 'absolute', left: demoRect.c * PCELL + 3, top: demoRect.r * PCELL + 3, width: gW, height: gH, borderRadius: 7, borderWidth: 2, borderColor: theme.accent, backgroundColor: theme.accent + '30', opacity: demoOpacity }} />
        <Animated.View pointerEvents="none" style={{ position: 'absolute', opacity: demoOpacity, transform: [{ translateX: fingerX }, { translateY: fingerY }] }}><Icon name="pointer" size={30} color={theme.ink} /></Animated.View>
        </View>
      </Animated.View>

      {/* progress pips for the 3 rectangles */}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
        {TARGETS.map((_, i) => (
          <Icon key={i} name="check" size={18} color={i < idx ? theme.good : theme.gridLine} />
        ))}
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Tutorial carousel                                                   */
/* ------------------------------------------------------------------ */

interface Page {
  title: string;
  body: string;
  demo: (theme: NativeTheme) => React.ReactNode;
}

const PAGES: Page[] = [
  {
    title: 'Welcome to Shikaku',
    body: 'Each puzzle is a grid dotted with numbers. Your goal is to divide the whole grid into rectangles — one number inside each.',
    demo: (t) => <CluesDemo theme={t} />,
  },
  {
    title: 'The number is the area',
    body: 'Every rectangle must contain exactly one clue, and its area must equal that number. A “3” means a rectangle covering exactly 3 cells.',
    demo: (t) => <AreaDemo theme={t} />,
  },
  {
    title: 'Fill it, no overlaps',
    body: 'Keep drawing rectangles until the entire grid is covered. Rectangles may never overlap — solve it and the puzzle is complete!',
    demo: (t) => <FillDemo theme={t} />,
  },
];

const TOTAL_STEPS = PAGES.length + 1; // +1 = interactive practice
const PRACTICE_STEP = PAGES.length;

export function Tutorial({ theme, onDone }: { theme: NativeTheme; onDone: () => void }) {
  const [page, setPage] = useState(0);
  const [practiceDone, setPracticeDone] = useState(false);
  const isPractice = page === PRACTICE_STEP;
  const p = PAGES[page];

  return (
    <View style={styles.overlay}>
      <View style={[styles.dim, { backgroundColor: 'rgba(58,47,26,0.6)' }]} />
      <View style={[styles.card, { backgroundColor: theme.card }]}>
        {/* Skip */}
        <TouchableOpacity onPress={onDone} style={styles.skip} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Text style={{ color: theme.muted, fontFamily: FONT.bodyHeavy }}>Skip</Text>
        </TouchableOpacity>

        {isPractice ? (
          <View key="practice" style={{ alignItems: 'center', width: '100%' }}>
            <Reveal delay={40}>
              <Text style={[styles.title, { color: theme.textHi }]}>Now you try!</Text>
            </Reveal>
            <View style={{ marginTop: 14, marginBottom: 6 }}>
              <PracticeGrid theme={theme} onComplete={() => setPracticeDone(true)} />
            </View>
          </View>
        ) : (
          <>
            {/* Animated demo — keyed by page so the animation restarts each step */}
            <View key={`demo-${page}`} style={styles.demoWrap}>
              <Pop>{p!.demo(theme)}</Pop>
            </View>
            <View key={`text-${page}`}>
              <Reveal delay={80}>
                <Text style={[styles.title, { color: theme.textHi }]}>{p!.title}</Text>
              </Reveal>
              <Reveal delay={180}>
                <Text style={[styles.body, { color: theme.muted }]}>{p!.body}</Text>
              </Reveal>
            </View>
          </>
        )}

        {/* Dots */}
        <View style={styles.dots}>
          {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
            <View
              key={i}
              style={{
                width: i === page ? 22 : 8,
                height: 8,
                borderRadius: 999,
                backgroundColor: i === page ? theme.primary : theme.gridLine,
              }}
            />
          ))}
        </View>

        {/* Nav */}
        <View style={{ flexDirection: 'row', gap: 10, width: '100%' }}>
          {page > 0 && (
            <View style={{ flex: 1 }}>
              <Btn theme={theme} variant="secondary" icon="back" onPress={() => setPage((v) => v - 1)}>Back</Btn>
            </View>
          )}
          <View style={{ flex: page > 0 ? 1.4 : 1 }}>
            <Btn
              theme={theme}
              variant="primary"
              icon={isPractice ? 'play' : 'chevron'}
              disabled={isPractice && !practiceDone}
              onPress={() => (isPractice ? onDone() : setPage((v) => v + 1))}
            >
              {isPractice ? 'Start Playing' : 'Next'}
            </Btn>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', padding: 24 },
  dim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  card: { width: '100%', maxWidth: 380, borderRadius: 32, padding: 22, alignItems: 'center' },
  skip: { position: 'absolute', top: 16, right: 18, zIndex: 5, padding: 4 },
  demoWrap: { height: N * CELL + 44, alignItems: 'center', justifyContent: 'flex-end', marginTop: 18, marginBottom: 20 },
  title: { fontSize: 24, fontFamily: FONT.display, textAlign: 'center', marginBottom: 8 },
  body: { fontSize: 14, lineHeight: 21, textAlign: 'center', minHeight: 84, fontFamily: FONT.body },
  dots: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', marginVertical: 20 },
});
