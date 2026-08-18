export type Grid = {
  cols: number;
  rows: number;
  cells: Uint8Array;
};

export function createGrid(cols: number, rows: number): Grid {
  return { cols, rows, cells: new Uint8Array(cols * rows) };
}

export function randomizeGrid(grid: Grid, aliveChance = 0.35): Grid {
  const cells = new Uint8Array(grid.cells.length);
  for (let i = 0; i < cells.length; i++) {
    cells[i] = Math.random() < aliveChance ? 1 : 0;
  }
  return { ...grid, cells };
}

export function clearGrid(grid: Grid): Grid {
  return { ...grid, cells: new Uint8Array(grid.cells.length) };
}

export function toggleCell(grid: Grid, col: number, row: number): Grid {
  const cells = new Uint8Array(grid.cells);
  const i = row * grid.cols + col;
  cells[i] = cells[i] ? 0 : 1;
  return { ...grid, cells };
}

export function setCellAlive(grid: Grid, col: number, row: number): Grid {
  const i = row * grid.cols + col;
  if (grid.cells[i] === 1) return grid;
  const cells = new Uint8Array(grid.cells);
  cells[i] = 1;
  return { ...grid, cells };
}

function countLiveNeighbors(grid: Grid, col: number, row: number): number {
  const { cols, rows, cells } = grid;
  let count = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      const x = (col + dx + cols) % cols;
      const y = (row + dy + rows) % rows;
      count += cells[y * cols + x];
    }
  }
  return count;
}

export function countAlive(grid: Grid): number {
  let count = 0;
  for (let i = 0; i < grid.cells.length; i++) {
    count += grid.cells[i];
  }
  return count;
}

export function hashGrid(grid: Grid): string {
  let hash = 2166136261;
  for (let i = 0; i < grid.cells.length; i++) {
    hash ^= grid.cells[i];
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

export function step(grid: Grid): Grid {
  const { cols, rows, cells } = grid;
  const next = new Uint8Array(cells.length);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const i = row * cols + col;
      const alive = cells[i] === 1;
      const neighbors = countLiveNeighbors(grid, col, row);
      next[i] = alive
        ? neighbors === 2 || neighbors === 3
          ? 1
          : 0
        : neighbors === 3
          ? 1
          : 0;
    }
  }
  return { ...grid, cells: next };
}
