export type Board = number[]; // length 16, row-major 4x4, 0 = empty

export const SIZE = 4;

export type Direction = "up" | "down" | "left" | "right";

export function createEmptyBoard(): Board {
  return new Array(SIZE * SIZE).fill(0);
}

export function emptyCells(board: Board): number[] {
  const out: number[] = [];
  for (let i = 0; i < board.length; i++) {
    if (board[i] === 0) out.push(i);
  }
  return out;
}

// Drops a new tile (90% a 2, 10% a 4) into a random empty cell.
export function spawnTile(board: Board): Board {
  const empties = emptyCells(board);
  if (empties.length === 0) return board;
  const index = empties[Math.floor(Math.random() * empties.length)];
  const next = [...board];
  next[index] = Math.random() < 0.9 ? 2 : 4;
  return next;
}

export function newBoard(): Board {
  return spawnTile(spawnTile(createEmptyBoard()));
}

function rowsOf(board: Board): number[][] {
  const rows: number[][] = [];
  for (let r = 0; r < SIZE; r++) {
    rows.push(board.slice(r * SIZE, r * SIZE + SIZE));
  }
  return rows;
}

function colsOf(board: Board): number[][] {
  const cols: number[][] = [];
  for (let c = 0; c < SIZE; c++) {
    const col: number[] = [];
    for (let r = 0; r < SIZE; r++) col.push(board[r * SIZE + c]);
    cols.push(col);
  }
  return cols;
}

function boardFromRows(rows: number[][]): Board {
  return rows.flat();
}

function boardFromCols(cols: number[][]): Board {
  const board = createEmptyBoard();
  for (let c = 0; c < SIZE; c++) {
    for (let r = 0; r < SIZE; r++) board[r * SIZE + c] = cols[c][r];
  }
  return board;
}

// Slides one line (row or column, already oriented left-to-right) toward
// index 0, merging equal neighbors once each. Returns the resulting line
// and the score gained from any merges.
function slideLineLeft(line: number[]): { line: number[]; gained: number } {
  const values = line.filter((v) => v !== 0);
  const result: number[] = [];
  let gained = 0;
  for (let i = 0; i < values.length; i++) {
    if (i + 1 < values.length && values[i] === values[i + 1]) {
      const merged = values[i] * 2;
      result.push(merged);
      gained += merged;
      i++;
    } else {
      result.push(values[i]);
    }
  }
  while (result.length < SIZE) result.push(0);
  return { line: result, gained };
}

export type MoveResult = { board: Board; moved: boolean; gained: number };

export function move(board: Board, direction: Direction): MoveResult {
  const vertical = direction === "up" || direction === "down";
  const reversed = direction === "right" || direction === "down";

  const lines = vertical ? colsOf(board) : rowsOf(board);
  const oriented = reversed ? lines.map((line) => [...line].reverse()) : lines;

  let gained = 0;
  const slid = oriented.map((line) => {
    const result = slideLineLeft(line);
    gained += result.gained;
    return result.line;
  });

  const restored = reversed ? slid.map((line) => [...line].reverse()) : slid;
  const nextBoard = vertical ? boardFromCols(restored) : boardFromRows(restored);
  const moved = nextBoard.some((v, i) => v !== board[i]);

  return { board: nextBoard, moved, gained };
}

export function canMove(board: Board): boolean {
  if (emptyCells(board).length > 0) return true;
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const v = board[r * SIZE + c];
      if (c + 1 < SIZE && board[r * SIZE + c + 1] === v) return true;
      if (r + 1 < SIZE && board[(r + 1) * SIZE + c] === v) return true;
    }
  }
  return false;
}

export function hasWon(board: Board): boolean {
  return board.some((v) => v >= 2048);
}
