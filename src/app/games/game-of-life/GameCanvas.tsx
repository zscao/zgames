"use client";

import { useEffect, useRef, useState } from "react";
import {
  Eraser,
  Gauge,
  Pause,
  Play,
  Rabbit,
  Shuffle,
  Sparkles,
  StepForward,
  Turtle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { textToGrid } from "./textToGrid";

const DESKTOP_COLS = 100;
const DESKTOP_ROWS = 60;
const CELL_SIZE = 8;
// Below this width, swap cols/rows so the grid is portrait instead of
// landscape, matching how mobile screens are taller than they are wide.
const MOBILE_QUERY = "(max-width: 639px)";
const ALIVE_COLOR = "#171717";
const DEAD_COLOR = "#f4f4f5";
const GRID_LINE_COLOR = "#e4e4e7";

const SPEED_OPTIONS = [
  { label: "Slow", stepsPerSecond: 4, icon: Turtle },
  { label: "Normal", stepsPerSecond: 10, icon: Gauge },
  { label: "Fast", stepsPerSecond: 24, icon: Rabbit },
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
  const gridRef = useRef<Grid>(createGrid(DESKTOP_COLS, DESKTOP_ROWS));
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
  const [textInput, setTextInput] = useState("");
  // Defaults to desktop (landscape) dims so the server render and first
  // client render match; the mobile-media-query effect corrects this once
  // it can safely check the viewport, then swaps cols/rows for portrait.
  const [dims, setDims] = useState({ cols: DESKTOP_COLS, rows: DESKTOP_ROWS });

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

  const spawnText = () => {
    const text = textInput.trim();
    if (!text) return;
    stopGame();
    gridRef.current = textToGrid(clearGrid(gridRef.current), text);
    resetHistory();
    setAliveCount(countAlive(gridRef.current));
    redraw();
  };

  const stopGame = () => {
    runningRef.current = false;
    setRunning(false);
  };

  const resetHistory = () => {
    cycleHistoryRef.current.clear();
    lastHashRef.current = null;
    generationRef.current = 0;
    setGeneration(0);
    setStatus("ready");
  };

  useEffect(() => {
    const mql = window.matchMedia(MOBILE_QUERY);
    const applyMatch = (isMobile: boolean) => {
      setDims(
        isMobile
          ? { cols: DESKTOP_ROWS, rows: DESKTOP_COLS }
          : { cols: DESKTOP_COLS, rows: DESKTOP_ROWS },
      );
    };
    applyMatch(mql.matches);
    const handleChange = (e: MediaQueryListEvent) => applyMatch(e.matches);
    mql.addEventListener("change", handleChange);
    return () => mql.removeEventListener("change", handleChange);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    gridRef.current = randomizeGrid(createGrid(dims.cols, dims.rows));
    resetHistory();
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
  }, [dims.cols, dims.rows]);

  const draggingRef = useRef(false);
  const lastToggledCellRef = useRef<{ col: number; row: number } | null>(
    null,
  );

  const getCellAt = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const col = Math.floor(((clientX - rect.left) / rect.width) * dims.cols);
    const row = Math.floor(((clientY - rect.top) / rect.height) * dims.rows);
    if (col < 0 || col >= dims.cols || row < 0 || row >= dims.rows) return null;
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
      <div
        className="flex w-full flex-wrap items-center justify-between gap-2"
        style={{ maxWidth: dims.cols * CELL_SIZE }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") spawnText();
            }}
            placeholder="Type a name or phrase…"
            maxLength={24}
            className="w-48 rounded-full"
          />
          <Button
            type="button"
            className="rounded-full"
            onClick={spawnText}
            disabled={!textInput.trim()}
          >
            <Sparkles size={14} />
            Spawn
          </Button>
          <span>or</span>
          <Button
            type="button"
            variant="secondary"
            className="rounded-full"
            onClick={() => {
              stopGame();
              gridRef.current = randomizeGrid(gridRef.current);
              resetHistory();
              setAliveCount(countAlive(gridRef.current));
              redraw();
            }}
          >
            <Shuffle size={14} />
            Randomize
          </Button>
          <Button
            type="button"
            variant="destructive"
            className="rounded-full"
            onClick={() => {
              stopGame();
              gridRef.current = clearGrid(gridRef.current);
              resetHistory();
              setAliveCount(0);
              redraw();
            }}
          >
            <Eraser size={14} />
            Clear
          </Button>
        </div>
        <div className="flex items-center gap-1 rounded-full border border-black/8 p-1 dark:border-white/8">
          <Button
            type="button"
            className="rounded-full"
            onClick={() => {
              setRunning((r) => {
                const next = !r;
                setStatus(next ? "evolving" : "paused");
                return next;
              });
            }}
            disabled={status === "stopped"}
          >
            {running ? (
              <Pause size={14} fill="currentColor" />
            ) : (
              <Play size={14} fill="currentColor" />
            )}
            {running ? "Pause" : "Play"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            className="rounded-full"
            onClick={() => {
              stopGame();
              advance();
              redraw();
            }}
          >
            <StepForward size={14} />
            Step
          </Button>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={dims.cols * CELL_SIZE}
        height={dims.rows * CELL_SIZE}
        onMouseDown={handlePointerDown}
        onMouseMove={handlePointerMove}
        className="max-w-full cursor-pointer rounded-lg border border-black/8 select-none dark:border-white/8"
      />

      <div
        className="flex w-full flex-wrap items-center justify-between gap-2 text-sm text-zinc-500 dark:text-zinc-400"
        style={{ maxWidth: dims.cols * CELL_SIZE }}
      >
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-black/8 px-2.5 py-1 dark:border-white/8">
            <span
              className={`h-1.5 w-1.5 rounded-full ${STATUS_INFO[status].dotClassName}`}
            />
            {STATUS_INFO[status].label}
          </span>
          <span>
            Generation {generation} · {aliveCount} alive.
          </span>
        </div>
        <div className="flex items-center gap-2">
          <div>SPEED:</div>
          <div className="flex items-center gap-1 rounded-full border border-black/8 p-1 dark:border-white/8">
            {SPEED_OPTIONS.map((option, index) => (
              <Button
                key={option.label}
                type="button"
                variant={index === speedIndex ? "default" : "ghost"}
                size="icon"
                className="rounded-full"
                onClick={() => setSpeedIndex(index)}
                title={option.label}
                aria-label={option.label}
              >
                <option.icon size={16} />
              </Button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
