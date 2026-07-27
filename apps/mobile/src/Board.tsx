import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { View, Text, PanResponder, Animated, Easing, StyleSheet, type GestureResponderEvent } from 'react-native';
import { rectStatus, rectContains, type Clue, type Rect } from '@shikaku/game-engine';
import type { NativeTheme } from './theme';
import { FONT } from './fonts';
import { Icon } from './Icon';

/**
 * Six candy color families. A clue tile, the drag preview over it, and the
 * rectangle that captures it all share one family — so the piece you draw is
 * always the color of the number it contains. The assignment is offset by a
 * per-puzzle hash, so every game gets a different coloring.
 */
interface Family {
  bg: string;
  text: string;
  line: string;
}
function familyPalette(theme: NativeTheme): Family[] {
  return [
    { bg: theme.primaryPale, text: theme.accent, line: theme.primary },
    { bg: theme.mintPale, text: theme.mintDeep, line: theme.mint },
    { bg: theme.skyPale, text: theme.skyDeep, line: theme.sky },
    { bg: theme.lavenderPale, text: theme.lavenderDeep, line: theme.lavender },
    { bg: theme.limePale, text: theme.limeDeep, line: theme.lime },
    { bg: '#FBE0EC', text: '#C2417F', line: '#EF7FB4' }, // rose — extra variety
  ];
}

export interface BoardHandle {
  cycleZoom: () => void;
  resetZoom: () => void;
}

interface Props {
  rows: number;
  cols: number;
  clues: Clue[];
  placed: Rect[];
  cell: number;
  solved: boolean;
  theme: NativeTheme;
  /** Colorblind aid: show a ✓/✕ shape badge on rectangles (not color alone). */
  colorblind?: boolean;
  onChange: (next: Rect[], added: Rect | null) => void;
  /** Feedback hook for non-draw gestures (zoom/lock/focus). */
  onUi?: () => void;
  /** Notifies the parent of the current zoom level (for pan/zoom hints). */
  onZoom?: (zoom: number) => void;
}

interface Drag {
  startR: number;
  startC: number;
  curR: number;
  curC: number;
}

const MAX_ZOOM = 3;
const LONG_PRESS_MS = 550;

const key = (r: Rect) => `${r.r},${r.c},${r.h},${r.w}`;
const overlaps = (a: Rect, b: Rect) => a.c < b.c + b.w && a.c + a.w > b.c && a.r < b.r + b.h && a.r + a.h > b.r;
const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
function rectFromDrag(d: Drag): Rect {
  return {
    r: Math.min(d.startR, d.curR),
    c: Math.min(d.startC, d.curC),
    h: Math.abs(d.startR - d.curR) + 1,
    w: Math.abs(d.startC - d.curC) + 1,
  };
}

export const Board = forwardRef<BoardHandle, Props>(function Board(
  { rows, cols, clues, placed, cell, solved, theme, colorblind, onChange, onUi, onZoom },
  ref,
) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [locked, setLocked] = useState<Set<string>>(() => new Set());

  const width = cols * cell;
  const height = rows * cell;
  const cx = width / 2;
  const cy = height / 2;

  // Mutable refs (live values inside the PanResponder closures).
  const zoomRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });
  const placedRef = useRef(placed);
  placedRef.current = placed;
  const lockedRef = useRef(locked);
  lockedRef.current = locked;
  const dragRef = useRef<Drag | null>(null);
  const pinchRef = useRef<{ dist: number; mid: { x: number; y: number }; zoom: number; pan: { x: number; y: number } } | null>(null);
  const longPress = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppress = useRef(false);
  const lastTwoFinger = useRef(0);

  const setZoomBoth = (z: number) => {
    zoomRef.current = z;
    setZoom(z);
    onZoom?.(z);
  };
  const setPanBoth = (p: { x: number; y: number }) => {
    panRef.current = p;
    setPan(p);
  };

  const clampPan = (p: { x: number; y: number }, s: number) => {
    const mx = (width * (s - 1)) / 2;
    const my = (height * (s - 1)) / 2;
    return { x: clamp(p.x, -mx, mx), y: clamp(p.y, -my, my) };
  };

  const applyZoom = (z: number) => {
    const nz = clamp(z, 1, MAX_ZOOM);
    setZoomBoth(nz);
    setPanBoth(clampPan(nz === 1 ? { x: 0, y: 0 } : panRef.current, nz));
  };

  useImperativeHandle(ref, () => ({
    // Toggle in/out: tap to zoom in (2×), tap again to zoom back out (1×).
    cycleZoom: () => {
      applyZoom(zoomRef.current > 1.01 ? 1 : 2);
      onUi?.();
    },
    resetZoom: () => {
      applyZoom(1);
      onUi?.();
    },
  }));

  /**
   * Local px (relative to the board container) → grid cell, inverting the
   * center-origin scale + pan. We use the touch's `locationX/locationY` (which
   * are relative to the responder view) rather than `pageX/pageY` minus a
   * measured window origin — the latter mismatched the window/status-bar frame
   * on Android and shifted every touch down by a row.
   */
  const cellAt = (localX: number, localY: number) => {
    const worldX = cx + (localX - cx - panRef.current.x) / zoomRef.current;
    const worldY = cy + (localY - cy - panRef.current.y) / zoomRef.current;
    return {
      c: clamp(Math.floor(worldX / cell), 0, cols - 1),
      r: clamp(Math.floor(worldY / cell), 0, rows - 1),
    };
  };

  const cancelLong = () => {
    if (longPress.current) {
      clearTimeout(longPress.current);
      longPress.current = null;
    }
  };

  // Distance is frame-independent, so pageX/pageY is fine for pinch scaling.
  const dist = (a: { pageX: number; pageY: number }, b: { pageX: number; pageY: number }) =>
    Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
  // Midpoint must be in the board's local frame → use locationX/locationY.
  const localMid = (a: { locationX: number; locationY: number }, b: { locationX: number; locationY: number }) => ({
    x: (a.locationX + b.locationX) / 2,
    y: (a.locationY + b.locationY) / 2,
  });

  const startPinch = (t0: any, t1: any) => {
    cancelLong();
    setDrag(null);
    dragRef.current = null;
    pinchRef.current = { dist: dist(t0, t1), mid: localMid(t0, t1), zoom: zoomRef.current, pan: { ...panRef.current } };
  };

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !solved,
        onMoveShouldSetPanResponder: () => !solved,
        onPanResponderGrant: (e: GestureResponderEvent) => {
          const ts = e.nativeEvent.touches;
          if (ts.length >= 2 && ts[0] && ts[1]) {
            startPinch(ts[0], ts[1]);
            return;
          }
          const { locationX, locationY } = e.nativeEvent;
          const { r, c } = cellAt(locationX, locationY);

          // Long-press a placed rectangle → toggle lock.
          const hit = placedRef.current.find((p) => rectContains(p, r, c));
          longPress.current = setTimeout(() => {
            if (hit) {
              setLocked((prev) => {
                const next = new Set(prev);
                const k = key(hit);
                next.has(k) ? next.delete(k) : next.add(k);
                return next;
              });
              suppress.current = true;
              onUi?.();
            }
          }, LONG_PRESS_MS);

          const d = { startR: r, startC: c, curR: r, curC: c };
          dragRef.current = d;
          setDrag(d);
        },
        onPanResponderMove: (e: GestureResponderEvent) => {
          const ts = e.nativeEvent.touches;
          if (ts.length >= 2 && ts[0] && ts[1]) {
            const a = ts[0];
            const b = ts[1];
            if (!pinchRef.current) startPinch(a, b);
            else {
              const p = pinchRef.current;
              const nd = dist(a, b);
              const mid = localMid(a, b);
              const nz = clamp((p.zoom * nd) / p.dist, 1, MAX_ZOOM);
              const worldAtStart = { x: cx + (p.mid.x - cx - p.pan.x) / p.zoom, y: cy + (p.mid.y - cy - p.pan.y) / p.zoom };
              const np = clampPan({ x: mid.x - cx - nz * (worldAtStart.x - cx), y: mid.y - cy - nz * (worldAtStart.y - cy) }, nz);
              setZoomBoth(nz);
              setPanBoth(np);
            }
            return;
          }
          if (!dragRef.current) return;
          const { locationX, locationY } = e.nativeEvent;
          const { r, c } = cellAt(locationX, locationY);
          if (r !== dragRef.current.curR || c !== dragRef.current.curC) {
            cancelLong();
            const d = { ...dragRef.current, curR: r, curC: c };
            dragRef.current = d;
            setDrag(d);
          }
        },
        onPanResponderRelease: () => endTouch(),
        onPanResponderTerminate: () => endTouch(),
      }),
    // Recreate when the puzzle geometry or solved state changes.
    [solved, cell, cols, rows, clues], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const isLocked = (p: Rect) => lockedRef.current.has(key(p));

  function endTouch() {
    cancelLong();

    if (pinchRef.current) {
      const was = pinchRef.current;
      pinchRef.current = null;
      // Near-stationary two-finger gesture → double-tap-to-reset.
      if (Math.abs(zoomRef.current - was.zoom) < 0.05) {
        const t = Date.now();
        if (t - lastTwoFinger.current < 400) {
          applyZoom(1);
          onUi?.();
          lastTwoFinger.current = 0;
        } else {
          lastTwoFinger.current = t;
        }
      }
      setDrag(null);
      dragRef.current = null;
      return;
    }

    if (suppress.current) {
      suppress.current = false;
      setDrag(null);
      dragRef.current = null;
      return;
    }

    const d = dragRef.current;
    dragRef.current = null;
    setDrag(null);
    if (!d) return;

    const rect = rectFromDrag(d);
    const isTap = rect.h === 1 && rect.w === 1;
    const current = placedRef.current;
    if (isTap) {
      const hit = current.find((p) => rectContains(p, rect.r, rect.c));
      if (hit) {
        if (!isLocked(hit)) onChange(current.filter((p) => p !== hit), null);
        return;
      }
    }
    // Overlap policy:
    //  • You may draw over a WRONG (invalid) rectangle to fix it — it's replaced.
    //  • You may NOT draw over a CORRECT (valid) rectangle, nor a locked/hint one.
    //    Such a move is rejected (board unchanged) so a good placement is never
    //    disturbed by accident.
    const conflicts = current.filter((p) => overlaps(p, rect));
    const blocked = conflicts.some((p) => isLocked(p) || rectStatus(p, clues).valid);
    if (blocked) {
      onChange(current, null); // same reference → Game treats it as a rejected move
      return;
    }
    // Only wrong (or no) pieces overlap → replace them with the new rectangle.
    const survivors = current.filter((p) => !overlaps(p, rect));
    onChange([...survivors, rect], rect);
  }

  const preview = drag ? rectFromDrag(drag) : null;

  // Clue→color-family assignment, reshuffled per puzzle via a clue-layout hash.
  const families = useMemo(() => familyPalette(theme), [theme]);
  const offset = useMemo(
    () => clues.reduce((a, cl) => a + cl.r * 7 + cl.c * 13 + cl.value * 31, 0) % families.length,
    [clues, families.length],
  );
  const familyOf = (i: number) => families[(i + offset) % families.length]!;
  /** Indices of the clues a rect covers (valid rects cover exactly one). */
  const cluesIn = (p: Rect) => clues.reduce<number[]>((acc, cl, i) => (rectContains(p, cl.r, cl.c) ? [...acc, i] : acc), []);

  // Preview matches the color of the number it currently contains; coral warns
  // about capturing two numbers; neutral until it reaches a number.
  const previewClues = preview ? cluesIn(preview) : [];
  const previewFam = previewClues.length === 1 ? familyOf(previewClues[0]!) : null;
  const previewLine = previewClues.length > 1 ? theme.coral : previewFam ? previewFam.line : theme.muted;
  // Colorblind aid for the live drag: once the preview touches a clue we can
  // judge it. `valid` = covers exactly one clue with matching area; `bad` = the
  // outline is warning (wrong area, or capturing two clues); neutral otherwise.
  const previewStatus = preview && previewClues.length > 0 ? rectStatus(preview, clues) : null;
  const previewValid = previewStatus?.valid ?? false;
  const previewBad = previewStatus != null && !previewStatus.valid;

  // Fade the board content in whenever a new puzzle loads.
  const contentFade = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    contentFade.setValue(0);
    const a = Animated.timing(contentFade, { toValue: 1, duration: 450, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [rows, cols, clues, contentFade]);

  return (
    <View
      style={[styles.board, { width, height, backgroundColor: theme.cell, borderColor: theme.gridLine }]}
      {...responder.panHandlers}
    >
      {/* Display-only content; pointerEvents none so touches hit the container
          (the responder), keeping locationX/locationY in the container's frame. */}
      <Animated.View
        pointerEvents="none"
        style={{ width, height, opacity: contentFade, transform: [{ translateX: pan.x }, { translateY: pan.y }, { scale: zoom }] }}
      >
        {/* Grid lines */}
        {Array.from({ length: cols - 1 }, (_, i) => (
          <View key={'v' + i} style={{ position: 'absolute', left: (i + 1) * cell, top: 0, width: 1, height, backgroundColor: theme.gridLine }} />
        ))}
        {Array.from({ length: rows - 1 }, (_, i) => (
          <View key={'h' + i} style={{ position: 'absolute', top: (i + 1) * cell, left: 0, height: 1, width, backgroundColor: theme.gridLine }} />
        ))}

        {/* Placed rectangles — colored like the clue they contain; coral when invalid */}
        {placed.map((p, i) => {
          const valid = rectStatus(p, clues).valid;
          const lock = isLocked(p);
          const inside = cluesIn(p);
          const fam = inside.length === 1 ? familyOf(inside[0]!) : null;
          const line = lock ? theme.gold : valid && fam ? fam.line : theme.coral;
          const fill = lock ? theme.gold + '26' : valid && fam ? fam.line + '30' : theme.coral + '2A';
          return (
            <View
              key={i}
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: p.c * cell + 2,
                top: p.r * cell + 2,
                width: p.w * cell - 4,
                height: p.h * cell - 4,
                borderRadius: 10,
                borderWidth: 2.5,
                borderStyle: lock ? 'dashed' : 'solid',
                borderColor: line,
                backgroundColor: fill,
              }}
            >
              {/* soft inner highlight so pieces feel glossy */}
              <View
                style={{
                  position: 'absolute',
                  top: 2,
                  left: 4,
                  right: 4,
                  height: Math.max(3, cell * 0.14),
                  borderRadius: 6,
                  backgroundColor: 'rgba(255,255,255,0.35)',
                }}
              />
              {lock && <View style={{ position: 'absolute', right: 3, top: 3 }}><Icon name="lock" size={10} color={theme.gold} /></View>}
              {/* Colorblind aid: a shape badge conveys valid/invalid without
                  relying on the coral-vs-family color difference. The badge sits
                  on a solid chip in a fixed high-contrast color (not the border
                  color) so the SHAPE — not the hue — carries the meaning. */}
              {colorblind && !lock && (
                <View
                  style={{
                    position: 'absolute',
                    right: 2,
                    top: 2,
                    width: 15,
                    height: 15,
                    borderRadius: 999,
                    backgroundColor: valid ? theme.ink : '#FFFFFF',
                    borderWidth: valid ? 0 : 2,
                    borderColor: theme.ink,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon name={valid ? 'check' : 'alert'} size={9} color={valid ? '#FFFFFF' : theme.ink} />
                </View>
              )}
            </View>
          );
        })}

        {/* Drag preview — dashed outline in the contained number's color.
            In colorblind mode a VALID preview switches to a solid border and a
            centered ✓ badge, while an invalid one keeps the dashed border and
            shows a ! badge — so the player knows whether the piece is right
            before releasing, without relying on the color shift. */}
        {preview && (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: preview.c * cell + 1,
              top: preview.r * cell + 1,
              width: preview.w * cell - 2,
              height: preview.h * cell - 2,
              borderRadius: 10,
              borderWidth: 2.5,
              borderStyle: colorblind && previewValid ? 'solid' : 'dashed',
              borderColor: previewLine,
              backgroundColor: previewLine + '22',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {colorblind && (previewValid || previewBad) && (
              <View
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: 999,
                  backgroundColor: previewValid ? theme.ink : '#FFFFFF',
                  borderWidth: previewValid ? 0 : 2,
                  borderColor: theme.ink,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon name={previewValid ? 'check' : 'alert'} size={12} color={previewValid ? '#FFFFFF' : theme.ink} />
              </View>
            )}
          </View>
        )}

        {/* Clues — little board-game tiles with playful rotation + gloss */}
        {clues.map((clue, i) => {
          const tint = familyOf(i);
          const inset = Math.max(2, cell * 0.1);
          const tile = cell - inset * 2;
          const rot = [-3, 2, -2, 3, -1, 2][i % 6]!;
          return (
            <View
              key={'c' + i}
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: clue.c * cell + inset,
                top: clue.r * cell + inset,
                width: tile,
                height: tile,
                borderRadius: tile * 0.28,
                backgroundColor: tint.bg,
                alignItems: 'center',
                justifyContent: 'center',
                transform: [{ rotate: `${rot}deg` }],
                shadowColor: theme.shadow,
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.25,
                shadowRadius: 3,
                elevation: 3,
              }}
            >
              <View
                style={{
                  position: 'absolute',
                  top: tile * 0.08,
                  left: tile * 0.14,
                  right: tile * 0.14,
                  height: tile * 0.2,
                  borderRadius: tile * 0.12,
                  backgroundColor: 'rgba(255,255,255,0.4)',
                }}
              />
              <Text
                style={{
                  color: tint.text,
                  fontFamily: FONT.display,
                  fontSize: tile * (clue.value >= 10 ? 0.46 : 0.56),
                }}
              >
                {clue.value}
              </Text>
            </View>
          );
        })}
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  board: {
    position: 'relative',
    borderWidth: 0,
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#9C7B3F',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 18,
    elevation: 8,
  },
});
