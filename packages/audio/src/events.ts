/**
 * Sound event catalog and procedural tone specs (PRD §8 sound effects).
 *
 * The engine is platform-agnostic: each event maps to a `ToneSpec` describing a
 * short sequence of notes that a backend can synthesize (Web Audio on web,
 * expo-av/native on mobile) or replace with a recorded asset. Keeping the specs
 * as plain data means the mapping is testable without any audio hardware.
 */

export type Channel = 'music' | 'effects' | 'ui' | 'ambient';

export type OscShape = 'sine' | 'square' | 'sawtooth' | 'triangle';

/** All game sound effects (PRD §8). */
export type SoundEvent =
  | 'cellSelect'
  | 'rectangleDraw'
  | 'correct'
  | 'wrong'
  | 'undo'
  | 'retry'
  | 'hint'
  | 'coin'
  | 'xp'
  | 'achievement'
  | 'complete'
  | 'uiTap'
  | 'clockTick'
  | 'clockTock'
  | 'victory'
  | 'defeat';

export interface ToneSpec {
  channel: Channel;
  /** Note frequencies in Hz, played in sequence. */
  notes: number[];
  shape: OscShape;
  /** Seconds per note. */
  noteDuration: number;
  /** Base gain 0..1 before channel volume is applied. */
  gain: number;
}

/**
 * C-major PENTATONIC palette (C D E G A across octaves).
 *
 * The whole SFX set is drawn from these five notes so nothing can ever clash —
 * with the two dissonance-prone scale degrees removed, any combination lands
 * consonant against the pentatonic music beds too. This is the core reason the
 * new audio reads as "premium & pleasant" rather than beepy. Timbres are all
 * soft (sine → bell, triangle → marimba); the renderer adds gentle harmonic
 * partials and a musical ring, so there are no buzzy sawtooth/square edges.
 */
const N = {
  C3: 130.81,
  D3: 146.83,
  E3: 164.81,
  G3: 196.0,
  A3: 220.0,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  G4: 392.0,
  A4: 440.0,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  G5: 783.99,
  A5: 880.0,
  C6: 1046.5,
  D6: 1174.66,
  E6: 1318.51,
  G6: 1567.98,
};

/** Event → tone spec. Effects use the `effects` channel; UI uses `ui`. */
export const SFX: Record<SoundEvent, ToneSpec> = {
  // Tapping a cell — soft high marimba tick.
  cellSelect: { channel: 'ui', notes: [N.E5], shape: 'triangle', noteDuration: 0.05, gain: 0.22 },
  // Committing a rectangle — a touch lower/rounder than a cell tap.
  rectangleDraw: { channel: 'ui', notes: [N.G4], shape: 'triangle', noteDuration: 0.05, gain: 0.22 },
  // Valid placement — bright rising bell third (C→G), clearly "yes".
  correct: { channel: 'effects', notes: [N.C5, N.G5], shape: 'sine', noteDuration: 0.09, gain: 0.36 },
  // Invalid — SOFT, forgiving low bloop (down a step), never grating. Casual
  // games keep mistakes low-stakes: a gentle woody "aww", not a buzzer.
  wrong: { channel: 'effects', notes: [N.E4, N.D4], shape: 'triangle', noteDuration: 0.12, gain: 0.3 },
  // Undo — gentle descending marimba.
  undo: { channel: 'ui', notes: [N.A4, N.E4], shape: 'triangle', noteDuration: 0.07, gain: 0.24 },
  // Retry — mirror of undo, rising & hopeful.
  retry: { channel: 'ui', notes: [N.E4, N.A4], shape: 'triangle', noteDuration: 0.07, gain: 0.24 },
  // Hint — sparkly magical shimmer climbing the pentatonic.
  hint: { channel: 'effects', notes: [N.G5, N.C6, N.E6], shape: 'sine', noteDuration: 0.08, gain: 0.28 },
  // Coin — bright ascending bell arpeggio, the classic sparkly pickup.
  coin: { channel: 'effects', notes: [N.C6, N.E6, N.G6], shape: 'sine', noteDuration: 0.07, gain: 0.3 },
  // XP — soft rising two-note.
  xp: { channel: 'effects', notes: [N.E5, N.A5], shape: 'triangle', noteDuration: 0.08, gain: 0.26 },
  // Achievement — warm four-note fanfare.
  achievement: { channel: 'effects', notes: [N.C5, N.E5, N.G5, N.C6], shape: 'sine', noteDuration: 0.11, gain: 0.38 },
  // Level cleared — sparkly pentatonic run.
  complete: { channel: 'effects', notes: [N.C5, N.E5, N.G5, N.A5, N.C6, N.E6], shape: 'sine', noteDuration: 0.11, gain: 0.42 },
  // Any tappable — barely-there soft click.
  uiTap: { channel: 'ui', notes: [N.C5], shape: 'sine', noteDuration: 0.04, gain: 0.16 },
  // Kept for completeness; the game screen no longer ticks each second. Soft woodblock.
  clockTick: { channel: 'ambient', notes: [N.G5], shape: 'triangle', noteDuration: 0.03, gain: 0.18 },
  clockTock: { channel: 'ambient', notes: [N.E5], shape: 'triangle', noteDuration: 0.03, gain: 0.16 },
  // Victory — sparkling ascending pentatonic fanfare, resonant & major.
  victory: {
    channel: 'effects',
    notes: [N.C5, N.E5, N.G5, N.A5, N.C6, N.G5, N.C6, N.E6],
    shape: 'sine',
    noteDuration: 0.16,
    gain: 0.48,
  },
  // Defeat — gentle descending pentatonic sigh (soft, forgiving — not a harsh sting).
  defeat: {
    channel: 'effects',
    notes: [N.A4, N.G4, N.E4, N.C4],
    shape: 'triangle',
    noteDuration: 0.26,
    gain: 0.36,
  },
};
