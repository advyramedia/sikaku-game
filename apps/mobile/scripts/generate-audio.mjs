/**
 * Generate the app's audio assets.
 *
 *   node scripts/generate-audio.mjs
 *
 * Renders every SFX ToneSpec from @shikaku/audio into assets/sfx/<event>.wav
 * and synthesizes a seamless ambient loop for each music theme into
 * assets/music/<theme>.wav. Deterministic (seeded PRNG) so re-runs produce
 * identical files. Requires the audio package to be built (npm run build).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SFX, MUSIC_THEMES } from '@shikaku/audio';

const RATE = 22050;
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// ---------------------------------------------------------------- utilities

/** Deterministic PRNG (mulberry32) so generated files are reproducible. */
function prng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function osc(shape, phase) {
  const p = phase - Math.floor(phase);
  switch (shape) {
    case 'sine':
      return Math.sin(2 * Math.PI * p);
    case 'square':
      return p < 0.5 ? 1 : -1;
    case 'sawtooth':
      return 2 * p - 1;
    case 'triangle':
      return p < 0.5 ? 4 * p - 1 : 3 - 4 * p;
  }
}

/** One-pole lowpass — softens the aliasing edges of square/saw. */
function lowpass(buf, cutoffHz) {
  const k = 1 - Math.exp((-2 * Math.PI * cutoffHz) / RATE);
  let y = 0;
  for (let i = 0; i < buf.length; i++) {
    y += k * (buf[i] - y);
    buf[i] = y;
  }
}

/** Crossfade the tail into the head so the buffer loops seamlessly. */
function makeLoopable(buf, fadeSeconds) {
  const f = Math.floor(fadeSeconds * RATE);
  const body = buf.length - f;
  for (let i = 0; i < f; i++) {
    const w = i / f;
    buf[i] = buf[i] * w + buf[body + i] * (1 - w);
  }
  return buf.subarray(0, body);
}

function normalize(buf, peak) {
  let max = 1e-9;
  for (const s of buf) max = Math.max(max, Math.abs(s));
  const g = peak / max;
  for (let i = 0; i < buf.length; i++) buf[i] *= g;
}

function writeWav(path, samples) {
  const n = samples.length;
  const data = Buffer.alloc(44 + n * 2);
  data.write('RIFF', 0);
  data.writeUInt32LE(36 + n * 2, 4);
  data.write('WAVEfmt ', 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20); // PCM
  data.writeUInt16LE(1, 22); // mono
  data.writeUInt32LE(RATE, 24);
  data.writeUInt32LE(RATE * 2, 28);
  data.writeUInt16LE(2, 32);
  data.writeUInt16LE(16, 34);
  data.write('data', 36);
  data.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), 44 + i * 2);
  }
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, data);
  return data.length;
}

// ------------------------------------------------------------------- SFX

/**
 * Render a ToneSpec as a soft bell/marimba arpeggio.
 *
 * Each note rings out past its step so notes overlap into a pleasant chord
 * (arpeggio feel). Timbre comes from additive harmonic partials — sine → a
 * glassy glockenspiel/bell, triangle → a rounder wooden marimba — with a
 * gentle 6 ms attack and a musical exponential decay. No sawtooth/square, so
 * nothing buzzes.
 */
function renderSfx(spec) {
  const isUi = spec.channel === 'ui';
  const ring = isUi ? 0.14 : 0.36; // how long each note keeps ringing
  const total = spec.notes.length * spec.noteDuration + ring + 0.05;
  const buf = new Float32Array(Math.ceil(total * RATE));
  const stepN = Math.floor(spec.noteDuration * RATE);
  const ringN = Math.floor(ring * RATE);
  // Additive partial recipe by shape [harmonic multiple, relative gain].
  const partials =
    spec.shape === 'sine'
      ? [[1, 1], [2, 0.5], [3, 0.22], [4.2, 0.1]] // inharmonic top → bell shimmer
      : [[1, 1], [2, 0.26], [3, 0.1]]; // triangle-ish → soft marimba/wood
  spec.notes.forEach((freq, idx) => {
    const start = idx * stepN;
    const len = stepN + ringN;
    for (let i = 0; i < len && start + i < buf.length; i++) {
      const t = i / RATE;
      const attack = Math.min(1, t / 0.006);
      const decay = Math.exp(-4.2 * (i / len));
      let s = 0;
      for (const [mult, g] of partials) s += Math.sin(2 * Math.PI * freq * mult * t) * g;
      buf[start + i] += s * attack * decay;
    }
  });
  normalize(buf, 0.8 * spec.gain + 0.08);
  return buf;
}

// ------------------------------------------------------------------ music

const CHORDS = {
  // Progressions as frequency stacks (Hz), one chord per bar.
  warm: [
    [130.81, 196.0, 261.63, 329.63], // C
    [110.0, 164.81, 261.63, 329.63], // Am
    [87.31, 174.61, 261.63, 349.23], // F
    [98.0, 196.0, 246.94, 293.66], // G
  ],
  minor: [
    [110.0, 164.81, 220.0, 261.63], // Am
    [87.31, 174.61, 220.0, 261.63], // F
    [130.81, 196.0, 261.63, 329.63], // C
    [82.41, 164.81, 246.94, 329.63], // Em
  ],
};

/** Sum a chord as slightly-detuned pad partials with a segment envelope. */
function addPad(buf, chord, start, len, gain, shape, rnd) {
  for (const f of chord) {
    for (const det of [0, 0.15, -0.15]) {
      const freq = f * (1 + det / 100);
      let phase = rnd();
      for (let i = 0; i < len && start + i < buf.length; i++) {
        const x = i / len;
        const env = Math.sin(Math.PI * Math.min(1, Math.max(0, x))) ** 0.8;
        phase += freq / RATE;
        buf[start + i] += osc(shape, phase) * env * gain;
      }
    }
  }
}

/** Soft decaying pluck/keys note. */
function addNote(buf, freq, start, dur, gain) {
  const len = Math.floor(dur * RATE);
  let phase = 0;
  for (let i = 0; i < len && start + i < buf.length; i++) {
    const t = i / RATE;
    const env = Math.min(1, t / 0.004) * Math.exp(-3.2 * (i / len));
    phase += freq / RATE;
    // Two partials ≈ soft electric-piano timbre.
    buf[start + i] += (Math.sin(2 * Math.PI * phase) + 0.35 * Math.sin(4 * Math.PI * phase)) * env * gain;
  }
}

/** Slowly amplitude-modulated filtered noise (wind / waves). */
function addNoiseWash(buf, rnd, { cutoff, lfoHz, depth, gain }) {
  const noise = new Float32Array(buf.length);
  for (let i = 0; i < noise.length; i++) noise[i] = rnd() * 2 - 1;
  lowpass(noise, cutoff);
  for (let i = 0; i < buf.length; i++) {
    const lfo = 1 - depth + depth * (0.5 + 0.5 * Math.sin(2 * Math.PI * lfoHz * (i / RATE) + Math.PI * 1.5));
    buf[i] += noise[i] * lfo * gain;
  }
}

/** Sparse gentle chirps/pings on top of a bed. */
function addSparkles(buf, rnd, { count, fMin, fMax, dur, gain, slide = 0 }) {
  for (let k = 0; k < count; k++) {
    const start = Math.floor(rnd() * (buf.length - dur * RATE - RATE));
    const f0 = fMin + rnd() * (fMax - fMin);
    const len = Math.floor(dur * RATE);
    let phase = 0;
    for (let i = 0; i < len; i++) {
      const x = i / len;
      const env = Math.sin(Math.PI * x) ** 2;
      phase += (f0 * (1 + slide * x)) / RATE;
      buf[start + i] += Math.sin(2 * Math.PI * phase) * env * gain;
    }
  }
}

/**
 * Soft bell/music-box note (additive partials + gentle ring) — the melodic
 * voice for the menu and focus beds. Brighter and glassier than addNote.
 */
function addBell(buf, freq, start, dur, gain) {
  const len = Math.floor(dur * RATE);
  for (let i = 0; i < len && start + i < buf.length; i++) {
    const t = i / RATE;
    const env = Math.min(1, t / 0.005) * Math.exp(-3.6 * (i / len));
    const s =
      Math.sin(2 * Math.PI * freq * t) +
      0.5 * Math.sin(2 * Math.PI * freq * 2 * t) +
      0.2 * Math.sin(2 * Math.PI * freq * 3 * t);
    buf[start + i] += s * env * gain;
  }
}

// C-major pentatonic across two octaves (C4..A5) — every note in these beds is
// drawn from here, so a wandering melody can never hit a sour note.
const PENTA = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];

/**
 * A gentle wandering pentatonic melody: steps up/down by small intervals so the
 * contour stays smooth, with rests (density < 1) for breathing room.
 */
function addMelody(buf, rnd, { start, end, step, gain, add = addBell, dur = null, density = 0.7 }) {
  let t = start;
  let idx = 2 + Math.floor(rnd() * (PENTA.length - 4));
  while (t < end) {
    if (rnd() < density) {
      idx = Math.max(0, Math.min(PENTA.length - 1, idx + Math.round(rnd() * 4 - 2)));
      add(buf, PENTA[idx], Math.floor(t * RATE), dur ?? step * 2.2, gain);
    }
    t += step;
  }
}

const LOOP = 28; // seconds before the loop crossfade
const FADE = 2.5;

const MUSIC_BUILDERS = {
  // MENU / HOME — warm welcoming music box over a soft pad. Inviting, calm,
  // never busy (Two Dots / Alto's menu feel).
  'lofi-focus': (buf, rnd) => {
    const bar = Math.floor((LOOP / 8) * RATE);
    for (let b = 0; b < 8; b++) addPad(buf, CHORDS.warm[b % 4], b * bar, bar, 0.05, 'triangle', rnd);
    addMelody(buf, rnd, { start: 1, end: LOOP - 1, step: 0.9, gain: 0.07, density: 0.55 });
    lowpass(buf, 4200);
  },
  // GAME / FOCUS — meditative, very sparse. A slow pad and the occasional soft
  // note; designed to aid concentration without pulling attention (replaces the
  // old per-second clock tick that made play feel tense).
  'relaxing-piano': (buf, rnd) => {
    addPad(buf, CHORDS.warm[0], 0, buf.length, 0.03, 'sine', rnd); // steady warm bed
    const bar = Math.floor((LOOP / 4) * RATE);
    for (let b = 0; b < 4; b++) addPad(buf, CHORDS.warm[b % 4], b * bar, bar, 0.025, 'triangle', rnd);
    addMelody(buf, rnd, { start: 2, end: LOOP - 2, step: 2.4, gain: 0.05, add: addNote, dur: 1.8, density: 0.6 });
    lowpass(buf, 3000);
  },
  'forest-ambient': (buf, rnd) => {
    addNoiseWash(buf, rnd, { cutoff: 500, lfoHz: 0.07, depth: 0.5, gain: 0.05 }); // wind
    addPad(buf, [98.0, 146.83], 0, buf.length, 0.03, 'sine', rnd); // ground drone
    addMelody(buf, rnd, { start: 2, end: LOOP - 2, step: 3.2, gain: 0.045, density: 0.5 }); // gentle flute-ish
  },
  'ocean-ambient': (buf, rnd) => {
    addNoiseWash(buf, rnd, { cutoff: 350, lfoHz: 0.09, depth: 0.75, gain: 0.09 }); // waves
    addNoiseWash(buf, rnd, { cutoff: 1200, lfoHz: 0.05, depth: 0.6, gain: 0.02 }); // spray
    addPad(buf, [130.81, 196.0], 0, buf.length, 0.028, 'sine', rnd); // deep swell (C)
  },
  'galaxy-synth': (buf, rnd) => {
    const bar = Math.floor((LOOP / 4) * RATE);
    for (let b = 0; b < 4; b++) addPad(buf, CHORDS.warm[b % 4], b * bar, bar, 0.04, 'triangle', rnd);
    lowpass(buf, 1800);
    addMelody(buf, rnd, { start: 1, end: LOOP - 1, step: 1.6, gain: 0.04, density: 0.45 }); // shimmering pings
  },
};

// ------------------------------------------------------------------- main

let total = 0;
for (const [event, spec] of Object.entries(SFX)) {
  total += writeWav(join(ROOT, 'assets', 'sfx', `${event}.wav`), renderSfx(spec));
}
console.log(`sfx: ${Object.keys(SFX).length} files`);

MUSIC_THEMES.forEach((theme, i) => {
  const buf = new Float32Array(Math.floor((LOOP + FADE) * RATE));
  MUSIC_BUILDERS[theme](buf, prng(1000 + i));
  const looped = makeLoopable(buf, FADE);
  normalize(looped, 0.88);
  total += writeWav(join(ROOT, 'assets', 'music', `${theme}.wav`), looped);
  console.log(`music: ${theme}`);
});
console.log(`total ${(total / 1024 / 1024).toFixed(1)} MB`);
