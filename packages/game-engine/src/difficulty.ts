import type { Clue, Difficulty } from './types.js';
import { factorPairs } from './grid.js';

/**
 * Grid size ranges per difficulty band. Each band grows across its own 100
 * levels through the sizes listed here (smallest first). See {@link levelSpec}.
 *
 *  - easy   5×5 → 7×7
 *  - medium 8×8 → 9×9
 *  - hard   10×10 → 12×12
 *  - expert 14×14 → 16×16
 *  - master 20×20
 */
export const DIFFICULTY_SIZES: Record<Difficulty, Array<[number, number]>> = {
  easy: [
    [5, 5],
    [6, 6],
    [7, 7],
  ],
  medium: [
    [8, 8],
    [9, 9],
  ],
  hard: [
    [10, 10],
    [11, 11],
    [12, 12],
  ],
  expert: [
    [14, 14],
    [15, 15],
    [16, 16],
  ],
  master: [[20, 20]],
  // Infinite scales without bound; callers may grow it over time. It sits at the
  // top of the ramp (master-class boards) since it only unlocks late.
  infinite: [[16, 16], [18, 18], [20, 20]],
};

/** Numbered levels offered per difficulty band (level select shows 1..N). */
export const LEVELS_PER_BAND = 100;

/** Ordered progression of the numbered (non-infinite) bands. */
export const BAND_ORDER: Difficulty[] = ['easy', 'medium', 'hard', 'expert', 'master'];

/**
 * The bands whose 50% completion unlocks the given band. A band opens once the
 * player has finished at least half of *each* prerequisite band (per the design:
 * hard needs 50% easy AND 50% medium, and so on up the chain).
 *
 * `easy` and `medium` are open from the start. `infinite` opens together with
 * `hard` — i.e. as soon as hard's prerequisites are met.
 */
export const UNLOCK_PREREQS: Partial<Record<Difficulty, Difficulty[]>> = {
  easy: [],
  medium: [],
  hard: ['easy', 'medium'],
  expert: ['medium', 'hard'],
  master: ['hard', 'expert'],
  infinite: ['easy', 'medium'], // same gate as hard
};

/** Fraction of a prerequisite band that must be completed to unlock the next. */
export const UNLOCK_THRESHOLD = 0.5;

/**
 * Whether `difficulty` is unlocked, given how many levels the player has
 * completed in each band (`completedByBand[band]` = count of finished levels).
 * Pure and UI-agnostic so mobile and web share one rule.
 */
export function bandUnlocked(
  difficulty: Difficulty,
  completedByBand: Partial<Record<Difficulty, number>>,
): boolean {
  const prereqs = UNLOCK_PREREQS[difficulty] ?? [];
  const need = Math.ceil(LEVELS_PER_BAND * UNLOCK_THRESHOLD);
  return prereqs.every((band) => (completedByBand[band] ?? 0) >= need);
}

/**
 * Per-level puzzle spec: maps a 1-based level number within a band to a concrete
 * grid size and generation constraints, so difficulty ramps smoothly across the
 * band's 100 levels.
 *
 *  - **Size grows in tiers**: the band's size list is spread across the 100
 *    levels (early levels use the smallest size, late levels the largest).
 *  - **Generation hardens**: as the level climbs the partition is biased toward
 *    more, smaller rectangles and clue numbers with more factor pairs, which
 *    raises the branching the solver (and the player) must reason through — so
 *    late levels routinely present "several placements look right, only one is"
 *    situations that punish guessing.
 */
export function levelSpec(
  difficulty: Difficulty,
  level: number,
): { rows: number; cols: number; minArea: number; maxArea: number; deceptionTarget: number } {
  const sizes = DIFFICULTY_SIZES[difficulty];
  const n = Math.max(1, LEVELS_PER_BAND);
  // Progress 0..1 across the band (level 1 -> 0, level 100 -> ~1).
  const t = Math.min(1, Math.max(0, (level - 1) / (n - 1)));
  // Tiered size: split the levels evenly across the band's size options.
  const tier = Math.min(sizes.length - 1, Math.floor(t * sizes.length));
  const [rows, cols] = sizes[tier]!;
  const total = rows * cols;

  // minArea stays at 2 so the board never shatters into a field of dull 1-cell
  // clues — the partitioner keeps both sides of every cut at >= minArea.
  const minArea = 2;
  // maxArea tightens with the level so late puzzles are made of more mid-size
  // rectangles to juggle (higher branching) rather than a couple of giant ones.
  const cap = Math.max(6, Math.round(1.6 * Math.max(rows, cols)));
  const looseMax = Math.min(cap, Math.max(9, Math.round(total / 3)));
  const tightMax = Math.min(cap, Math.max(7, Math.round(total / 5)));
  const maxArea = Math.max(minArea + 3, Math.round(looseMax - t * (looseMax - tightMax)));

  // How hard the puzzle should push the player to reason (more ambiguous clues,
  // fewer forced gimmes). Rises with band base difficulty and level number.
  const bandFloor: Record<Difficulty, number> = {
    easy: 4, medium: 12, hard: 22, expert: 30, master: 38, infinite: 34,
  };
  const deceptionTarget = Math.round(bandFloor[difficulty] + t * 18);
  return { rows, cols, minArea, maxArea, deceptionTarget };
}

/**
 * Heuristic difficulty score (higher = harder).
 *
 * Intuition: a puzzle is harder when clues admit many candidate rectangles
 * (more branching for the solver) and when there are more clues to juggle.
 * This refines the coarse size-based band so we can, e.g., reject a too-easy
 * "expert" puzzle.
 */
export function scoreDifficulty(clues: Clue[], rows: number, cols: number): number {
  let candidateBranching = 0;

  for (const clue of clues) {
    // Approximate the number of placements: factor pairs that could fit.
    let placements = 0;
    for (const [h, w] of factorPairs(clue.value)) {
      if (h <= rows && w <= cols) {
        // Rough count of top-left anchors keeping (clue.r, clue.c) inside.
        const rRange = Math.min(clue.r, rows - h) - Math.max(0, clue.r - h + 1) + 1;
        const cRange = Math.min(clue.c, cols - w) - Math.max(0, clue.c - w + 1) + 1;
        if (rRange > 0 && cRange > 0) placements += rRange * cRange;
      }
    }
    candidateBranching += Math.max(0, placements - 1);
  }

  const sizeFactor = rows * cols;
  const clueDensity = clues.length / sizeFactor;

  // Weighted blend, then normalize to a friendly 0..100-ish range.
  const raw = candidateBranching * 1.5 + sizeFactor * 0.4 + (1 - clueDensity) * 30;
  return Math.round(raw);
}

/** Map a difficulty band to a target score window for acceptance/rejection. */
export function targetScore(difficulty: Difficulty): { min: number; max: number } {
  switch (difficulty) {
    case 'easy':
      return { min: 0, max: 40 };
    case 'medium':
      return { min: 30, max: 80 };
    case 'hard':
      return { min: 60, max: 140 };
    case 'expert':
      return { min: 110, max: 220 };
    case 'master':
      return { min: 180, max: Infinity };
    case 'infinite':
      return { min: 0, max: Infinity };
  }
}

/** Number of stars (1-3) earned, per PRD §13. */
export function computeStars(opts: {
  mistakes: number;
  hintsUsed: number;
  /** Solve time in seconds. */
  timeSeconds: number;
  /** Par time for the puzzle in seconds (e.g. derived from size). */
  parSeconds: number;
}): 1 | 2 | 3 {
  const { mistakes, hintsUsed, timeSeconds, parSeconds } = opts;
  if (mistakes === 0 && hintsUsed === 0 && timeSeconds <= parSeconds) return 3;
  if (mistakes <= 2) return 2;
  return 1;
}
