export type Board = number[]; // length 81, row-major, 0 = empty, 1-9 = digit

export type Difficulty = "easy" | "medium" | "hard" | "expert" | "master";

export const DIFFICULTIES: Difficulty[] = [
  "easy",
  "medium",
  "hard",
  "expert",
  "master",
];

// Target number of given clues left after digging holes. Lower clue counts
// don't always converge exactly (see generatePuzzle) but land close enough
// to make each tier meaningfully harder than the last.
const TARGET_CLUES: Record<Difficulty, number> = {
  easy: 46,
  medium: 38,
  hard: 30,
  expert: 26,
  master: 22,
};

export type Puzzle = {
  puzzle: Board;
  solution: Board;
};

const BOX_OF = new Int8Array(81);
for (let row = 0; row < 9; row++) {
  for (let col = 0; col < 9; col++) {
    BOX_OF[row * 9 + col] = Math.floor(row / 3) * 3 + Math.floor(col / 3);
  }
}

export function rowOf(index: number): number {
  return Math.floor(index / 9);
}

export function colOf(index: number): number {
  return index % 9;
}

export function boxOf(index: number): number {
  return BOX_OF[index];
}

function shuffled<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function popcount(x: number): number {
  x = x - ((x >> 1) & 0x55555555);
  x = (x & 0x33333333) + ((x >> 2) & 0x33333333);
  return (((x + (x >> 4)) & 0x0f0f0f0f) * 0x01010101) >> 24;
}

function isValidPlacement(
  board: Board,
  row: number,
  col: number,
  val: number,
): boolean {
  for (let i = 0; i < 9; i++) {
    if (board[row * 9 + i] === val) return false;
    if (board[i * 9 + col] === val) return false;
  }
  const boxRow = Math.floor(row / 3) * 3;
  const boxCol = Math.floor(col / 3) * 3;
  for (let r = boxRow; r < boxRow + 3; r++) {
    for (let c = boxCol; c < boxCol + 3; c++) {
      if (board[r * 9 + c] === val) return false;
    }
  }
  return true;
}

// Builds a fully solved board via randomized backtracking. Random digit
// order at each cell makes a distinct valid grid every call.
function generateSolvedBoard(): Board {
  const board: Board = new Array(81).fill(0);

  function fill(index: number): boolean {
    if (index === 81) return true;
    const row = Math.floor(index / 9);
    const col = index % 9;
    for (const val of shuffled([1, 2, 3, 4, 5, 6, 7, 8, 9])) {
      if (isValidPlacement(board, row, col, val)) {
        board[index] = val;
        if (fill(index + 1)) return true;
        board[index] = 0;
      }
    }
    return false;
  }

  fill(0);
  return board;
}

// Counts solutions for `board`, stopping early once `limit` is reached.
// Uses bitmasks for candidate lookup and a minimum-remaining-values
// heuristic (always branch on the emptiest cell first) so this stays fast
// even on near-minimal puzzles, where a naive left-to-right scan can blow
// up combinatorially.
function countSolutions(board: Board, limit: number): number {
  const cells = Int8Array.from(board);
  const rowMask = new Int16Array(9);
  const colMask = new Int16Array(9);
  const boxMask = new Int16Array(9);
  const empties: number[] = [];

  for (let i = 0; i < 81; i++) {
    if (cells[i] === 0) {
      empties.push(i);
      continue;
    }
    const bit = 1 << (cells[i] - 1);
    rowMask[rowOf(i)] |= bit;
    colMask[colOf(i)] |= bit;
    boxMask[boxOf(i)] |= bit;
  }

  let count = 0;

  function solve(remaining: number[]): boolean {
    if (remaining.length === 0) {
      count++;
      return count >= limit;
    }

    let pickAt = -1;
    let pickCandidates = 0;
    let pickCount = 10;
    for (let k = 0; k < remaining.length; k++) {
      const i = remaining[k];
      const used = rowMask[rowOf(i)] | colMask[colOf(i)] | boxMask[boxOf(i)];
      const candidates = ~used & 0x1ff;
      const n = popcount(candidates);
      if (n < pickCount) {
        pickCount = n;
        pickAt = k;
        pickCandidates = candidates;
        if (n <= 1) break;
      }
    }
    if (pickCount === 0) return false;

    const i = remaining[pickAt];
    const r = rowOf(i);
    const c = colOf(i);
    const b = boxOf(i);
    const rest = remaining.slice(0, pickAt).concat(remaining.slice(pickAt + 1));

    let candidates = pickCandidates;
    while (candidates) {
      const bit = candidates & -candidates;
      candidates ^= bit;
      rowMask[r] |= bit;
      colMask[c] |= bit;
      boxMask[b] |= bit;
      if (solve(rest)) {
        rowMask[r] ^= bit;
        colMask[c] ^= bit;
        boxMask[b] ^= bit;
        return true;
      }
      rowMask[r] ^= bit;
      colMask[c] ^= bit;
      boxMask[b] ^= bit;
    }
    return false;
  }

  solve(empties);
  return count;
}

// Hard cap on recursive branch attempts. Boards seen in real play (a
// puzzle's original givens plus whatever the player has entered) resolve
// in well under this. The cap exists because, unlike countSolutions
// (only ever called on boards this module carefully dug from a known
// solution), solve() takes arbitrary input from the live UI — a sparse
// or internally-contradictory board (e.g. very few filled cells, or a
// duplicate value in the same row/column/box) can make plain MRV
// backtracking blow up combinatorially. Bounding the step count keeps
// solve() from ever stalling the caller; it just reports "no solution
// found" instead.
const MAX_SOLVE_STEPS = 1_000_000;

// Solves an arbitrary board (any mix of givens and user entries, not just
// ones this module generated) and returns the first solution found, or
// null if the board has no valid completion (or none was found within
// the step budget above). Same bitmask + MRV approach as countSolutions,
// but stops at the first solution and returns it instead of just
// counting.
export function solve(board: Board): Board | null {
  const cells = Int8Array.from(board);
  const rowMask = new Int16Array(9);
  const colMask = new Int16Array(9);
  const boxMask = new Int16Array(9);
  const empties: number[] = [];

  for (let i = 0; i < 81; i++) {
    if (cells[i] === 0) {
      empties.push(i);
      continue;
    }
    const bit = 1 << (cells[i] - 1);
    rowMask[rowOf(i)] |= bit;
    colMask[colOf(i)] |= bit;
    boxMask[boxOf(i)] |= bit;
  }

  let stepsRemaining = MAX_SOLVE_STEPS;

  function step(remaining: number[]): boolean {
    if (stepsRemaining-- <= 0) return false;
    if (remaining.length === 0) return true;

    let pickAt = -1;
    let pickCandidates = 0;
    let pickCount = 10;
    for (let k = 0; k < remaining.length; k++) {
      const i = remaining[k];
      const used = rowMask[rowOf(i)] | colMask[colOf(i)] | boxMask[boxOf(i)];
      const candidates = ~used & 0x1ff;
      const n = popcount(candidates);
      if (n < pickCount) {
        pickCount = n;
        pickAt = k;
        pickCandidates = candidates;
        if (n <= 1) break;
      }
    }
    if (pickCount === 0) return false;

    const i = remaining[pickAt];
    const r = rowOf(i);
    const c = colOf(i);
    const b = boxOf(i);
    const rest = remaining.slice(0, pickAt).concat(remaining.slice(pickAt + 1));

    let candidates = pickCandidates;
    while (candidates) {
      const bit = candidates & -candidates;
      candidates ^= bit;
      cells[i] = 31 - Math.clz32(bit) + 1;
      rowMask[r] |= bit;
      colMask[c] |= bit;
      boxMask[b] |= bit;
      if (step(rest)) return true;
      rowMask[r] ^= bit;
      colMask[c] ^= bit;
      boxMask[b] ^= bit;
      cells[i] = 0;
    }
    return false;
  }

  if (!step(empties)) return null;
  return Array.from(cells);
}

// Removes clues one at a time (in random order), keeping a removal only
// when the puzzle still has exactly one solution. Stops once the target
// clue count is reached or every cell has been tried.
export function generatePuzzle(difficulty: Difficulty): Puzzle {
  const solution = generateSolvedBoard();
  const puzzle = [...solution];
  const targetClues = TARGET_CLUES[difficulty];

  let clues = 81;
  for (const index of shuffled([...Array(81).keys()])) {
    if (clues <= targetClues) break;
    const backup = puzzle[index];
    puzzle[index] = 0;
    if (countSolutions(puzzle, 2) === 1) {
      clues--;
    } else {
      puzzle[index] = backup;
    }
  }

  return { puzzle, solution };
}

// Every peer index (same row, column, or box) for a given cell, excluding
// itself.
export function peersOf(index: number): number[] {
  const row = rowOf(index);
  const col = colOf(index);
  const box = boxOf(index);
  const peers = new Set<number>();
  for (let i = 0; i < 81; i++) {
    if (i === index) continue;
    if (rowOf(i) === row || colOf(i) === col || boxOf(i) === box) {
      peers.add(i);
    }
  }
  return [...peers];
}

// Indices that conflict with a duplicate value shared with `index`,
// restricted to that cell's row/column/box.
export function conflictsAt(board: Board, index: number): Set<number> {
  const val = board[index];
  const conflicts = new Set<number>();
  if (val === 0) return conflicts;
  for (const peer of peersOf(index)) {
    if (board[peer] === val) conflicts.add(peer);
  }
  return conflicts;
}

export function isComplete(board: Board): boolean {
  return board.every((v) => v !== 0);
}

export function hasAnyConflict(board: Board): boolean {
  for (let i = 0; i < 81; i++) {
    if (board[i] === 0) continue;
    if (conflictsAt(board, i).size > 0) return true;
  }
  return false;
}

export function isSolved(board: Board): boolean {
  return isComplete(board) && !hasAnyConflict(board);
}
