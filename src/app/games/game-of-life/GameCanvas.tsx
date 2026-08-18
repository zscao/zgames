"use client";

import { useEffect, useRef, useState } from "react";
import {
  type Grid,
  clearGrid,
  countAlive,
  createGrid,
  hashGrid,
  randomizeGrid,
  setCellAlive,
  step,
  toggleCell,
} from "./engine";

const COLS = 80;
const ROWS = 50;
const CELL_SIZE = 10;
const ALIVE_COLOR = "#171717";
const DEAD_COLOR = "#f4f4f5";
const GRID_LINE_COLOR = "#e4e4e7";

const SPEED_OPTIONS = [
  { label: "Slow", stepsPerSecond: 4 },
  { label: "Normal", stepsPerSecond: 10 },
  { label: "Fast", stepsPerSecond: 24 },
];

// How many past generations we keep hashes for when checking whether the
// board has settled into a repeating cycle (an oscillator or still life).
const CYCLE_HISTORY_LIMIT = 60;

type Status = "ready" | "evolving" | "stable" | "paused" | "stopped";

const STATUS_INFO: Record<Status, { label: string; dotClassName: string }> = {
  ready: { label: "Ready", dotClassName: "bg-zinc-400" },
  evolving: { label: "Evolving", dotClassName: "bg-emerald-500" },
  stable: { label: "Stable", dotClassName: "bg-amber-500" },
  paused: { label: "Paused", dotClassName: "bg-zinc-400" },
  stopped: { label: "Stopped", dotClassName: "bg-red-500" },
};

function drawGrid(ctx: CanvasRenderingContext2D, grid: Grid) {
  const { cols, rows, cells } = grid;

  ctx.fillStyle = DEAD_COLOR;
  ctx.fillRect(0, 0, cols * CELL_SIZE, rows * CELL_SIZE);

  ctx.fillStyle = ALIVE_COLOR;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if (cells[row * cols + col]) {
        ctx.fillRect(col * CELL_SIZE, row * CELL_SIZE, CELL_SIZE, CELL_SIZE);
      }
    }
  }

  ctx.strokeStyle = GRID_LINE_COLOR;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let col = 0; col <= cols; col++) {
    ctx.moveTo(col * CELL_SIZE + 0.5, 0);
    ctx.lineTo(col * CELL_SIZE + 0.5, rows * CELL_SIZE);
  }
  for (let row = 0; row <= rows; row++) {
    ctx.moveTo(0, row * CELL_SIZE + 0.5);
    ctx.lineTo(cols * CELL_SIZE, row * CELL_SIZE + 0.5);
  }
  ctx.stroke();
}

export function GameCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gridRef = useRef<Grid>(randomizeGrid(createGrid(COLS, ROWS)));
  const runningRef = useRef(false);
  const stepsPerSecondRef = useRef(SPEED_OPTIONS[1].stepsPerSecond);
  const generationRef = useRef(0);
  const lastHashRef = useRef<string | null>(null);
  const cycleHistoryRef = useRef<Map<string, number>>(new Map());

  const [running, setRunning] = useState(false);
  const [speedIndex, setSpeedIndex] = useState(1);
  const [generation, setGeneration] = useState(0);
  const [status, setStatus] = useState<Status>("ready");
  const [aliveCount, setAliveCount] = useState(0);

  useEffect(() => {
    runningRef.current = running;
  }, [running]);

  useEffect(() => {
    stepsPerSecondRef.current = SPEED_OPTIONS[speedIndex].stepsPerSecond;
  }, [speedIndex]);

  const redraw = () => {
    const ctx = canvasRef.current?.getContext("2d");
    if (ctx) drawGrid(ctx, gridRef.current);
  };

  // Advances the simulation by one generation and classifies the result:
  // identical to the previous generation means the board has settled
  // (stopped), a match further back in the window means it's oscillating
  // (stable), otherwise it's still changing (evolving).
  const advance = () => {
    gridRef.current = step(gridRef.current);
    generationRef.current += 1;
    setGeneration(generationRef.current);
    setAliveCount(countAlive(gridRef.current));

    const hash = hashGrid(gridRef.current);
    const history = cycleHistoryRef.current;

    if (lastHashRef.current !== null && hash === lastHashRef.current) {
      setStatus("stopped");
      runningRef.current = false;
      setRunning(false);
    } else if (history.has(hash)) {
      setStatus("stable");
    } else {
      setStatus("evolving");
    }

    history.set(hash, generationRef.current);
    if (history.size > CYCLE_HISTORY_LIMIT) {
      const oldestKey = history.keys().next().value;
      if (oldestKey !== undefined) history.delete(oldestKey);
    }
    lastHashRef.current = hash;
  };

  const resetHistory = () => {
    cycleHistoryRef.current.clear();
    lastHashRef.current = null;
    generationRef.current = 0;
    setGeneration(0);
    setStatus("ready");
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    drawGrid(ctx, gridRef.current);
    setAliveCount(countAlive(gridRef.current));

    let rafId: number;
    let lastStepTime = 0;

    const tick = (time: number) => {
      rafId = requestAnimationFrame(tick);
      if (!runningRef.current) return;

      const interval = 1000 / stepsPerSecondRef.current;
      if (time - lastStepTime < interval) return;
      lastStepTime = time;

      advance();
      drawGrid(ctx, gridRef.current);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const draggingRef = useRef(false);
  const lastToggledCellRef = useRef<{ col: number; row: number } | null>(
    null,
  );

  const getCellAt = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const col = Math.floor(((clientX - rect.left) / rect.width) * COLS);
    const row = Math.floor(((clientY - rect.top) / rect.height) * ROWS);
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return null;
    return { col, row };
  };

  const toggleAt = (col: number, row: number) => {
    gridRef.current = toggleCell(gridRef.current, col, row);
    setAliveCount(countAlive(gridRef.current));
    redraw();
  };

  const setAliveAt = (col: number, row: number) => {
    const next = setCellAlive(gridRef.current, col, row);
    if (next === gridRef.current) return;
    gridRef.current = next;
    setAliveCount(countAlive(gridRef.current));
    redraw();
  };

  const handlePointerDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    const cell = getCellAt(e.clientX, e.clientY);
    if (!cell) return;
    draggingRef.current = true;
    lastToggledCellRef.current = cell;
    toggleAt(cell.col, cell.row);
  };

  const handlePointerMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current) return;
    const cell = getCellAt(e.clientX, e.clientY);
    if (!cell) return;
    const last = lastToggledCellRef.current;
    if (last && last.col === cell.col && last.row === cell.row) return;
    lastToggledCellRef.current = cell;
    setAliveAt(cell.col, cell.row);
  };

  useEffect(() => {
    const stopDragging = () => {
      draggingRef.current = false;
      lastToggledCellRef.current = null;
    };
    window.addEventListener("mouseup", stopDragging);
    return () => window.removeEventListener("mouseup", stopDragging);
  }, []);

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => {
            setRunning((r) => {
              const next = !r;
              setStatus(next ? "evolving" : "paused");
              return next;
            });
          }}
          disabled={status === "stopped"}
          className="rounded-full bg-foreground px-4 py-2 text-sm font-medium text-background transition-colors hover:bg-[#383838] disabled:opacity-40 dark:hover:bg-[#ccc]"
        >
          {running ? "Pause" : "Play"}
        </button>
        <button
          type="button"
          onClick={() => {
            advance();
            redraw();
          }}
          disabled={running}
          className="rounded-full border border-black/8 px-4 py-2 text-sm font-medium transition-colors hover:bg-black/4 disabled:opacity-40 dark:border-white/8 dark:hover:bg-[#1a1a1a]"
        >
          Step
        </button>
        <button
          type="button"
          onClick={() => {
            gridRef.current = randomizeGrid(gridRef.current);
            resetHistory();
            setAliveCount(countAlive(gridRef.current));
            redraw();
          }}
          className="rounded-full border border-black/8 px-4 py-2 text-sm font-medium transition-colors hover:bg-black/4 dark:border-white/8 dark:hover:bg-[#1a1a1a]"
        >
          Randomize
        </button>
        <button
          type="button"
          onClick={() => {
            gridRef.current = clearGrid(gridRef.current);
            resetHistory();
            setAliveCount(0);
            redraw();
          }}
          className="rounded-full border border-black/8 px-4 py-2 text-sm font-medium transition-colors hover:bg-black/4 dark:border-white/8 dark:hover:bg-[#1a1a1a]"
        >
          Clear
        </button>

        <div className="flex items-center gap-1 rounded-full border border-black/8 p-1 dark:border-white/8">
          {SPEED_OPTIONS.map((option, index) => (
            <button
              key={option.label}
              type="button"
              onClick={() => setSpeedIndex(index)}
              className={`rounded-full px-3 py-1 text-sm font-medium transition-colors ${
                index === speedIndex
                  ? "bg-foreground text-background"
                  : "hover:bg-black/4 dark:hover:bg-[#1a1a1a]"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-black/8 px-2.5 py-1 dark:border-white/8">
          <span
            className={`h-1.5 w-1.5 rounded-full ${STATUS_INFO[status].dotClassName}`}
          />
          {STATUS_INFO[status].label}
        </span>
        <span>
          Generation {generation} · {aliveCount} alive — click to toggle,
          drag to draw cells
        </span>
      </div>

      <canvas
        ref={canvasRef}
        width={COLS * CELL_SIZE}
        height={ROWS * CELL_SIZE}
        onMouseDown={handlePointerDown}
        onMouseMove={handlePointerMove}
        className="max-w-full cursor-pointer rounded-lg border border-black/8 select-none dark:border-white/8"
      />
    </div>
  );
}
