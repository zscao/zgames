export type Difficulty = "beginner" | "intermediate" | "expert";

export const DIFFICULTIES: Difficulty[] = ["beginner", "intermediate", "expert"];

export type BoardConfig = { width: number; height: number; mines: number };

export const CONFIGS: Record<Difficulty, BoardConfig> = {
  beginner: { width: 9, height: 9, mines: 10 },
  intermediate: { width: 16, height: 16, mines: 40 },
  expert: { width: 30, height: 16, mines: 99 },
};

export type Cell = {
  mine: boolean;
  adjacent: number;
  revealed: boolean;
  flagged: boolean;
};

export function createGrid(width: number, height: number): Cell[] {
  return Array.from({ length: width * height }, () => ({
    mine: false,
    adjacent: 0,
    revealed: false,
    flagged: false,
  }));
}

export function rowOf(index: number, width: number): number {
  return Math.floor(index / width);
}

export function colOf(index: number, width: number): number {
  return index % width;
}

export function neighborsOf(index: number, width: number, height: number): number[] {
  const row = rowOf(index, width);
  const col = colOf(index, width);
  const out: number[] = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const r = row + dr;
      const c = col + dc;
      if (r < 0 || r >= height || c < 0 || c >= width) continue;
      out.push(r * width + c);
    }
  }
  return out;
}

// Places mines on every cell except `safe`, so the board is only known once
// the player's first click tells us which area must stay clear. `safe` is
// the clicked cell plus its neighbors, which guarantees that cell has zero
// adjacent mines and its flood reveal opens up real space instead of a
// single tile — no more instant-death first clicks.
export function placeMines(
  width: number,
  height: number,
  mineCount: number,
  safe: Set<number>,
): Cell[] {
  const grid = createGrid(width, height);
  const candidates: number[] = [];
  for (let i = 0; i < width * height; i++) {
    if (!safe.has(i)) candidates.push(i);
  }
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  for (const i of candidates.slice(0, mineCount)) {
    grid[i].mine = true;
  }
  for (let i = 0; i < grid.length; i++) {
    if (grid[i].mine) continue;
    grid[i].adjacent = neighborsOf(i, width, height).filter((n) => grid[n].mine).length;
  }
  return grid;
}

// Reveals `start` and, if it has no adjacent mines, floods outward through
// the connected region of zero-adjacent cells, also revealing the numbered
// cells bordering that region. Returns a new grid; does not mutate.
export function floodReveal(
  grid: Cell[],
  width: number,
  height: number,
  start: number,
): Cell[] {
  const next = grid.map((c) => ({ ...c }));
  const stack = [start];
  while (stack.length) {
    const i = stack.pop()!;
    const cell = next[i];
    if (cell.revealed || cell.flagged) continue;
    cell.revealed = true;
    if (cell.adjacent === 0 && !cell.mine) {
      for (const n of neighborsOf(i, width, height)) {
        if (!next[n].revealed && !next[n].flagged) stack.push(n);
      }
    }
  }
  return next;
}

export function countFlags(grid: Cell[]): number {
  return grid.reduce((n, c) => n + (c.flagged ? 1 : 0), 0);
}

export function isWin(grid: Cell[]): boolean {
  return grid.every((c) => c.mine || c.revealed);
}
