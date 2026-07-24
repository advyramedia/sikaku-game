import { describe, it, expect } from 'vitest';
import {
  generatePuzzle,
  solve,
  hasUniqueSolution,
  validateSolution,
  generateDailyChallenge,
  dateKey,
  Rng,
  hashSeed,
  factorPairs,
  computeStars,
  scoreDifficulty,
  targetScore,
  levelSpec,
  bandUnlocked,
  LEVELS_PER_BAND,
  DIFFICULTY_SIZES,
  BAND_ORDER,
  type Difficulty,
} from '../src/index.js';
import { isSolved } from '../src/play.js';

describe('Rng', () => {
  it('is deterministic for the same seed', () => {
    const a = new Rng(12345);
    const b = new Rng(12345);
    const seqA = Array.from({ length: 10 }, () => a.next());
    const seqB = Array.from({ length: 10 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });

  it('produces ints within range', () => {
    const rng = new Rng(7);
    for (let i = 0; i < 1000; i++) {
      const v = rng.int(3, 9);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(9);
    }
  });

  it('hashSeed is stable and order-sensitive', () => {
    expect(hashSeed('2026-06-12')).toBe(hashSeed('2026-06-12'));
    expect(hashSeed('ab')).not.toBe(hashSeed('ba'));
  });
});

describe('factorPairs', () => {
  it('returns all factor pairs', () => {
    expect(factorPairs(6)).toEqual([
      [1, 6],
      [2, 3],
      [3, 2],
      [6, 1],
    ]);
    expect(factorPairs(7)).toEqual([
      [1, 7],
      [7, 1],
    ]);
  });
});

describe('solver', () => {
  it('finds the unique solution of a hand-made puzzle', () => {
    // 2x2 grid split into two 1x2 horizontal rectangles.
    const clues = [
      { r: 0, c: 0, value: 2 },
      { r: 1, c: 0, value: 2 },
    ];
    const res = solve(clues, 2, 2);
    expect(res.status).toBe('unique');
  });

  it('detects an ambiguous (multiple-solution) puzzle', () => {
    // 2x2 with two area-2 clues on the diagonal admits two tilings
    // (two horizontal 1x2 strips OR two vertical 2x1 strips).
    const clues = [
      { r: 0, c: 0, value: 2 },
      { r: 1, c: 1, value: 2 },
    ];
    expect(solve(clues, 2, 2).status).toBe('multiple');
  });

  it('returns none when clue areas do not fill the grid', () => {
    const clues = [{ r: 0, c: 0, value: 2 }];
    expect(solve(clues, 2, 2).status).toBe('none');
  });

  it('returns none when no valid tiling exists', () => {
    // Single clue of area 4 on a 2x2 grid, but value mismatch with placement
    // making no rectangle of area 3 — use unsatisfiable areas.
    const clues = [
      { r: 0, c: 0, value: 1 },
      { r: 0, c: 1, value: 3 },
    ];
    // Area-3 rectangle (1x3 or 3x1) cannot fit in a 2-wide/2-tall grid.
    expect(solve(clues, 2, 2).status).toBe('none');
  });
});

describe('generatePuzzle', () => {
  const cases: Array<{ d: Difficulty; rows: number; cols: number }> = [
    { d: 'easy', rows: 4, cols: 4 },
    { d: 'easy', rows: 5, cols: 5 },
    { d: 'medium', rows: 6, cols: 6 },
    { d: 'medium', rows: 7, cols: 7 },
    { d: 'hard', rows: 8, cols: 8 },
    { d: 'hard', rows: 9, cols: 9 },
    { d: 'expert', rows: 10, cols: 10 },
  ];

  for (const { d, rows, cols } of cases) {
    it(`generates a uniquely-solvable ${rows}x${cols} (${d}) puzzle`, () => {
      const { puzzle, solution } = generatePuzzle({
        rows,
        cols,
        seed: rows * 1000 + cols,
        difficulty: d,
      });

      // Clue areas fill the grid.
      const sum = puzzle.clues.reduce((a, c) => a + c.value, 0);
      expect(sum).toBe(rows * cols);

      // The generator's own solution is valid.
      expect(validateSolution(solution, puzzle.clues, rows, cols)).toBe(true);

      // And the puzzle is uniquely solvable.
      expect(hasUniqueSolution(puzzle.clues, rows, cols)).toBe(true);
    });
  }

  it('is deterministic: same seed yields identical puzzle', () => {
    const a = generatePuzzle({ rows: 6, cols: 6, seed: 999, difficulty: 'medium' });
    const b = generatePuzzle({ rows: 6, cols: 6, seed: 999, difficulty: 'medium' });
    expect(a.puzzle.clues).toEqual(b.puzzle.clues);
  });

  it('different seeds usually yield different puzzles', () => {
    const a = generatePuzzle({ rows: 6, cols: 6, seed: 1, difficulty: 'medium' });
    const b = generatePuzzle({ rows: 6, cols: 6, seed: 2, difficulty: 'medium' });
    expect(a.puzzle.clues).not.toEqual(b.puzzle.clues);
  });
});

describe('daily challenge', () => {
  it('formats the date key in UTC', () => {
    expect(dateKey(new Date(Date.UTC(2026, 5, 12)))).toBe('2026-06-12');
  });

  it('produces the same puzzle for the same date', () => {
    const date = new Date(Date.UTC(2026, 5, 12));
    const a = generateDailyChallenge(date);
    const b = generateDailyChallenge(date);
    expect(a.puzzle.id).toBe('daily-2026-06-12');
    expect(a.puzzle.clues).toEqual(b.puzzle.clues);
  });

  it('produces different puzzles on different dates', () => {
    const a = generateDailyChallenge(new Date(Date.UTC(2026, 5, 12)));
    const b = generateDailyChallenge(new Date(Date.UTC(2026, 5, 13)));
    expect(a.puzzle.clues).not.toEqual(b.puzzle.clues);
  });

  it('the daily puzzle is uniquely solvable', () => {
    const { puzzle } = generateDailyChallenge(new Date(Date.UTC(2026, 5, 12)));
    expect(hasUniqueSolution(puzzle.clues, puzzle.rows, puzzle.cols)).toBe(true);
  });
});

describe('computeStars', () => {
  const par = 100;
  it('awards 3 stars for a flawless, in-par solve', () => {
    expect(computeStars({ mistakes: 0, hintsUsed: 0, timeSeconds: 100, parSeconds: par })).toBe(3);
    expect(computeStars({ mistakes: 0, hintsUsed: 0, timeSeconds: 40, parSeconds: par })).toBe(3);
  });

  it('denies the 3rd star when over par, even if flawless', () => {
    expect(computeStars({ mistakes: 0, hintsUsed: 0, timeSeconds: 101, parSeconds: par })).toBe(2);
  });

  it('denies the 3rd star when a hint was used, even with 0 mistakes in par', () => {
    expect(computeStars({ mistakes: 0, hintsUsed: 1, timeSeconds: 50, parSeconds: par })).toBe(2);
  });

  it('gives 2 stars up to 2 mistakes, then 1 star', () => {
    expect(computeStars({ mistakes: 2, hintsUsed: 0, timeSeconds: 50, parSeconds: par })).toBe(2);
    expect(computeStars({ mistakes: 3, hintsUsed: 0, timeSeconds: 50, parSeconds: par })).toBe(1);
  });

  it('always returns 1, 2, or 3', () => {
    for (const m of [0, 1, 2, 5, 20]) {
      const s = computeStars({ mistakes: m, hintsUsed: 0, timeSeconds: 999, parSeconds: par });
      expect([1, 2, 3]).toContain(s);
    }
  });
});

describe('scoreDifficulty & targetScore bands', () => {
  it('scores an empty board as a small non-negative number', () => {
    expect(scoreDifficulty([], 6, 6)).toBeGreaterThanOrEqual(0);
  });

  it('a denser grid of clues generally scores differently than a sparse one', () => {
    const sparse = scoreDifficulty([{ r: 0, c: 0, value: 36 }], 6, 6);
    const { puzzle } = generatePuzzle({ rows: 6, cols: 6, seed: 42, difficulty: 'medium' });
    const dense = scoreDifficulty(puzzle.clues, 6, 6);
    expect(dense).not.toBe(sparse);
  });

  it('bands are ordered and non-overlapping at the low end', () => {
    const easy = targetScore('easy');
    const hard = targetScore('hard');
    const expert = targetScore('expert');
    expect(easy.min).toBeLessThanOrEqual(easy.max);
    expect(hard.min).toBeGreaterThan(easy.min);
    expect(expert.min).toBeGreaterThan(hard.min);
  });

  it('generated puzzles land in (or near) their difficulty band', () => {
    // The generator relaxes the band after its strict budget, so we allow a
    // tolerance — but the score should never be wildly off-band.
    const cases: Difficulty[] = ['easy', 'medium', 'hard'];
    for (const d of cases) {
      const [rows, cols] = d === 'easy' ? [5, 5] : d === 'medium' ? [7, 7] : [9, 9];
      const { puzzle } = generatePuzzle({ rows, cols, seed: 7, difficulty: d });
      const band = targetScore(d);
      // Score is within the band, or within a reasonable relaxation of it.
      // (The heuristic scales with grid size, so larger bands drift high; this
      // guards against a *gross* mismatch, not exact band membership.)
      const tol = 90;
      expect(puzzle.score).toBeGreaterThanOrEqual(band.min - tol);
      expect(puzzle.score).toBeLessThanOrEqual(band.max + tol);
    }
  });
});

describe('generatePuzzle robustness (all bands + fuzz)', () => {
  const bands: Array<{ d: Difficulty; rows: number; cols: number }> = [
    { d: 'easy', rows: 4, cols: 4 },
    { d: 'medium', rows: 7, cols: 7 },
    { d: 'hard', rows: 9, cols: 9 },
    { d: 'expert', rows: 11, cols: 11 },
    { d: 'master', rows: 12, cols: 12 },
    { d: 'infinite', rows: 9, cols: 9 },
  ];

  for (const { d, rows, cols } of bands) {
    it(`always returns a valid, uniquely-solvable ${d} ${rows}x${cols}`, () => {
      const { puzzle, solution } = generatePuzzle({ rows, cols, seed: 1234 + rows, difficulty: d });
      expect(puzzle.clues.reduce((a, c) => a + c.value, 0)).toBe(rows * cols);
      expect(validateSolution(solution, puzzle.clues, rows, cols)).toBe(true);
      expect(hasUniqueSolution(puzzle.clues, rows, cols)).toBe(true);
      // The returned solution is accepted by the play-side win check too.
      expect(isSolved(solution.map((s) => ({ r: s.r, c: s.c, h: s.h, w: s.w })), puzzle.clues, rows, cols)).toBe(true);
    });
  }

  it('degrades gracefully under a tiny attempt budget (fallback path)', () => {
    // maxAttempts: 1 makes the main loop almost always fail its band, forcing
    // the relaxed/fallback path — which must still return a valid puzzle.
    for (let seed = 0; seed < 8; seed++) {
      const { puzzle, solution } = generatePuzzle({ rows: 8, cols: 8, seed, difficulty: 'expert', maxAttempts: 1 });
      expect(puzzle.clues.reduce((a, c) => a + c.value, 0)).toBe(64);
      expect(validateSolution(solution, puzzle.clues, 8, 8)).toBe(true);
      expect(hasUniqueSolution(puzzle.clues, 8, 8)).toBe(true);
    }
  });

  it('fuzz: 20 random medium puzzles are all solvable & self-consistent', () => {
    for (let seed = 100; seed < 120; seed++) {
      const { puzzle, solution } = generatePuzzle({ rows: 6, cols: 6, seed, difficulty: 'medium' });
      expect(validateSolution(solution, puzzle.clues, 6, 6)).toBe(true);
      expect(hasUniqueSolution(puzzle.clues, 6, 6)).toBe(true);
    }
  });
});

describe('levelSpec (per-level size & difficulty ramp)', () => {
  it('offers 100 numbered levels per band', () => {
    expect(LEVELS_PER_BAND).toBe(100);
  });

  it('ramps grid size from the band minimum (level 1) to its maximum (level 100)', () => {
    const cases: Array<[Difficulty, [number, number], [number, number]]> = [
      ['easy', [5, 5], [7, 7]],
      ['medium', [8, 8], [9, 9]],
      ['hard', [10, 10], [12, 12]],
      ['expert', [14, 14], [16, 16]],
      ['master', [20, 20], [20, 20]],
    ];
    for (const [band, first, last] of cases) {
      const lo = levelSpec(band, 1);
      const hi = levelSpec(band, 100);
      expect([lo.rows, lo.cols]).toEqual(first);
      expect([hi.rows, hi.cols]).toEqual(last);
    }
  });

  it('never emits a size outside the band size list, and grows monotonically', () => {
    for (const band of BAND_ORDER) {
      const sizes = DIFFICULTY_SIZES[band];
      let prev = 0;
      for (let lvl = 1; lvl <= 100; lvl++) {
        const { rows, cols } = levelSpec(band, lvl);
        expect(sizes.some(([r, c]) => r === rows && c === cols)).toBe(true);
        expect(rows * cols).toBeGreaterThanOrEqual(prev);
        prev = rows * cols;
      }
    }
  });

  it('raises the deception target as levels climb', () => {
    for (const band of BAND_ORDER) {
      expect(levelSpec(band, 100).deceptionTarget).toBeGreaterThan(levelSpec(band, 1).deceptionTarget);
    }
  });

  it('generates a valid, unique puzzle for every level spec (sampled)', () => {
    for (const band of BAND_ORDER) {
      for (const lvl of [1, 25, 50, 75, 100]) {
        const spec = levelSpec(band, lvl);
        const { puzzle, solution } = generatePuzzle({
          rows: spec.rows, cols: spec.cols, seed: hashSeed(`${band}-${lvl}`), difficulty: band,
          minArea: spec.minArea, maxArea: spec.maxArea, deceptionTarget: spec.deceptionTarget,
        });
        expect(puzzle.clues.reduce((a, c) => a + c.value, 0)).toBe(spec.rows * spec.cols);
        expect(validateSolution(solution, puzzle.clues, spec.rows, spec.cols)).toBe(true);
        expect(hasUniqueSolution(puzzle.clues, spec.rows, spec.cols)).toBe(true);
      }
    }
  });

  it('deceptionTarget biases toward higher-scoring (harder) puzzles', () => {
    // Same size/seed: a high deception target should not yield an easier puzzle
    // than no target, and usually a harder one. Average over seeds to de-noise.
    let plainSum = 0, hardSum = 0;
    for (let seed = 0; seed < 12; seed++) {
      const plain = generatePuzzle({ rows: 9, cols: 9, seed, difficulty: 'medium' });
      const hard = generatePuzzle({ rows: 9, cols: 9, seed, difficulty: 'medium', deceptionTarget: 60 });
      plainSum += plain.puzzle.score;
      hardSum += hard.puzzle.score;
    }
    expect(hardSum).toBeGreaterThanOrEqual(plainSum);
  });
});

describe('bandUnlocked (completion-based progression)', () => {
  const half = Math.ceil(LEVELS_PER_BAND * 0.5);

  it('opens easy and medium from the start', () => {
    expect(bandUnlocked('easy', {})).toBe(true);
    expect(bandUnlocked('medium', {})).toBe(true);
  });

  it('locks hard until 50% of BOTH easy and medium are done', () => {
    expect(bandUnlocked('hard', { easy: half, medium: half - 1 })).toBe(false);
    expect(bandUnlocked('hard', { easy: half - 1, medium: half })).toBe(false);
    expect(bandUnlocked('hard', { easy: half, medium: half })).toBe(true);
  });

  it('unlocks infinite on the same gate as hard', () => {
    expect(bandUnlocked('infinite', { easy: half, medium: half })).toBe(true);
    expect(bandUnlocked('infinite', { easy: half, medium: 0 })).toBe(false);
  });

  it('chains expert (needs medium+hard) and master (needs hard+expert)', () => {
    expect(bandUnlocked('expert', { medium: half, hard: half })).toBe(true);
    expect(bandUnlocked('expert', { medium: half, hard: half - 1 })).toBe(false);
    expect(bandUnlocked('master', { hard: half, expert: half })).toBe(true);
    expect(bandUnlocked('master', { hard: half, expert: 0 })).toBe(false);
  });
});
