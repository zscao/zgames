"use client";

import { useEffect, useMemo, useState } from "react";
import { Bomb, Flag, RefreshCw, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  type Cell,
  type Difficulty,
  CONFIGS,
  DIFFICULTIES,
  countFlags,
  createGrid,
  floodReveal,
  isWin,
  neighborsOf,
  placeMines,
} from "./engine";

type Status = "playing" | "won" | "lost";

const STATUS_INFO: Record<Status, { label: string; dotClassName: string }> = {
  playing: { label: "In progress", dotClassName: "bg-zinc-400" },
  won: { label: "Cleared", dotClassName: "bg-emerald-500" },
  lost: { label: "Detonated", dotClassName: "bg-destructive" },
};

const NUMBER_COLORS: Record<number, string> = {
  1: "text-blue-600 dark:text-blue-400",
  2: "text-emerald-600 dark:text-emerald-400",
  3: "text-red-600 dark:text-red-400",
  4: "text-violet-600 dark:text-violet-400",
  5: "text-amber-700 dark:text-amber-500",
  6: "text-cyan-600 dark:text-cyan-400",
  7: "text-foreground",
  8: "text-zinc-500 dark:text-zinc-400",
};

// Wider boards need a wider container to keep cells legible; keyed by
// difficulty so Tailwind's static class scanner picks up every variant.
const BOARD_MAX_WIDTH: Record<Difficulty, string> = {
  beginner: "max-w-md",
  intermediate: "max-w-lg",
  expert: "max-w-3xl",
};

function formatTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

// Expert's 30×16 board is landscape and unusable on a narrow phone screen,
// so below the sm breakpoint it's displayed transposed to 16×30 (portrait)
// instead. The underlying grid/mine layout is unchanged — only the
// row/column each cell is drawn at.
function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const mql = window.matchMedia("(max-width: 639px)");
    const update = () => setIsMobile(mql.matches);
    update();
    mql.addEventListener("change", update);
    return () => mql.removeEventListener("change", update);
  }, []);
  return isMobile;
}

export function GameBoard() {
  const [difficulty, setDifficulty] = useState<Difficulty>("beginner");
  const [grid, setGrid] = useState<Cell[]>(() =>
    createGrid(CONFIGS.beginner.width, CONFIGS.beginner.height),
  );
  const [status, setStatus] = useState<Status>("playing");
  const [minesPlaced, setMinesPlaced] = useState(false);
  const [flagMode, setFlagMode] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [explodedIndex, setExplodedIndex] = useState<number | null>(null);

  const isMobile = useIsMobile();
  const { width, height, mines: mineCount } = CONFIGS[difficulty];
  const transpose = difficulty === "expert" && isMobile;
  const displayWidth = transpose ? height : width;
  const displayHeight = transpose ? width : height;

  // Maps each on-screen grid position to the underlying cell index it
  // displays. Identity when not transposed.
  const cellOrder = useMemo(() => {
    const order = new Array<number>(width * height);
    for (let displayIndex = 0; displayIndex < order.length; displayIndex++) {
      if (!transpose) {
        order[displayIndex] = displayIndex;
        continue;
      }
      const displayRow = Math.floor(displayIndex / displayWidth);
      const displayCol = displayIndex % displayWidth;
      order[displayIndex] = displayCol * width + displayRow;
    }
    return order;
  }, [transpose, width, height, displayWidth]);

  const newGame = (nextDifficulty: Difficulty) => {
    const next = CONFIGS[nextDifficulty];
    setDifficulty(nextDifficulty);
    setGrid(createGrid(next.width, next.height));
    setStatus("playing");
    setMinesPlaced(false);
    setFlagMode(false);
    setElapsed(0);
    setExplodedIndex(null);
  };

  useEffect(() => {
    if (status !== "playing" || !minesPlaced) return;
    const id = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [status, minesPlaced]);

  const revealCell = (index: number) => {
    if (status !== "playing") return;
    const cell = grid[index];
    if (!cell || cell.flagged || cell.revealed) return;

    let working = grid;
    if (!minesPlaced) {
      const safe = new Set([index, ...neighborsOf(index, width, height)]);
      working = placeMines(width, height, mineCount, safe);
      setMinesPlaced(true);
    }

    if (working[index].mine) {
      setGrid(working.map((c) => (c.mine ? { ...c, revealed: true } : c)));
      setExplodedIndex(index);
      setStatus("lost");
      return;
    }

    const next = floodReveal(working, width, height, index);
    if (isWin(next)) {
      setGrid(next.map((c) => (c.mine ? { ...c, flagged: true } : c)));
      setStatus("won");
    } else {
      setGrid(next);
    }
  };

  const toggleFlag = (index: number, e?: { preventDefault: () => void }) => {
    e?.preventDefault();
    if (status !== "playing") return;
    const cell = grid[index];
    if (!cell || cell.revealed) return;
    setGrid((g) => g.map((c, i) => (i === index ? { ...c, flagged: !c.flagged } : c)));
  };

  const handleCellClick = (index: number) => {
    if (flagMode) toggleFlag(index);
    else revealCell(index);
  };

  const minesRemaining = mineCount - countFlags(grid);

  return (
    <div className="flex flex-col items-center gap-4">
      <div className={cn("flex w-full flex-wrap items-center justify-between gap-2", BOARD_MAX_WIDTH[difficulty])}>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={difficulty}
            onValueChange={(value) => newGame(value as Difficulty)}
          >
            <SelectTrigger className="rounded-full capitalize" aria-label="Difficulty">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DIFFICULTIES.map((d) => (
                <SelectItem key={d} value={d} className="capitalize">
                  {d}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            type="button"
            variant="default"
            size="sm"
            className="rounded-full"
            onClick={() => newGame(difficulty)}
          >
            <RefreshCw size={14} />
            New Game
          </Button>
        </div>
        <div className="flex items-center gap-1 rounded-full border border-black/8 p-1 dark:border-white/8">
          <Button
            type="button"
            variant={flagMode ? "default" : "ghost"}
            size="icon"
            className={cn("rounded-full", !flagMode && "text-primary hover:text-primary")}
            onClick={() => setFlagMode((m) => !m)}
            disabled={status !== "playing"}
            title="Toggle flag mode"
            aria-label="Toggle flag mode"
          >
            <Flag size={16} />
          </Button>
        </div>
      </div>

      <div className={cn("relative w-full", BOARD_MAX_WIDTH[difficulty])}>
        <div
          className="mx-auto grid w-full gap-[3px] rounded-lg border border-black/10 bg-black/5 p-[3px] select-none dark:border-white/10 dark:bg-white/5"
          style={{
            aspectRatio: `${displayWidth} / ${displayHeight}`,
            gridTemplateColumns: `repeat(${displayWidth}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${displayHeight}, minmax(0, 1fr))`,
          }}
          role="grid"
          aria-label="ZenMines board"
        >
          {cellOrder.map((originalIndex, displayIndex) => {
            const cell = grid[originalIndex];
            const isExploded = explodedIndex === originalIndex;

            return (
              <button
                key={displayIndex}
                type="button"
                role="gridcell"
                onClick={() => handleCellClick(originalIndex)}
                onContextMenu={(e) => toggleFlag(originalIndex, e)}
                className={cn(
                  "flex items-center justify-center rounded-[5px] text-xs font-semibold transition-all sm:text-sm",
                  cell.revealed
                    ? "bg-black/3 dark:bg-white/4"
                    : "bg-black/18 shadow-sm hover:-translate-y-px hover:bg-black/22 hover:shadow-md active:translate-y-0 active:bg-black/26 active:shadow-inner dark:bg-white/22 dark:hover:bg-white/28 dark:active:bg-white/34",
                  isExploded && "bg-destructive/20",
                )}
              >
                {cell.revealed ? (
                  cell.mine ? (
                    <Bomb
                      size={14}
                      className={isExploded ? "text-destructive" : "text-foreground"}
                    />
                  ) : cell.adjacent > 0 ? (
                    <span className={NUMBER_COLORS[cell.adjacent]}>{cell.adjacent}</span>
                  ) : null
                ) : cell.flagged ? (
                  <Flag size={14} className="text-destructive" />
                ) : null}
              </button>
            );
          })}
        </div>

        {status !== "playing" && (
          <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-background/90 backdrop-blur-sm">
            <div className="flex flex-col items-center gap-2 text-center">
              {status === "won" ? (
                <>
                  <Trophy size={32} className="text-primary" />
                  <p className="text-lg font-semibold">Cleared!</p>
                </>
              ) : (
                <>
                  <Bomb size={32} className="text-destructive" />
                  <p className="text-lg font-semibold">Boom!</p>
                </>
              )}
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                {formatTime(elapsed)}
              </p>
              <Button
                type="button"
                className="mt-2 rounded-full"
                onClick={() => newGame(difficulty)}
              >
                <RefreshCw size={14} />
                Play again
              </Button>
            </div>
          </div>
        )}
      </div>

      <div className={cn("flex w-full flex-wrap items-center justify-between gap-2 text-sm text-zinc-500 dark:text-zinc-400", BOARD_MAX_WIDTH[difficulty])}>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-black/8 px-2.5 py-1 dark:border-white/8">
            <span
              className={`h-1.5 w-1.5 rounded-full ${STATUS_INFO[status].dotClassName}`}
            />
            {STATUS_INFO[status].label}
          </span>
          <span className="inline-flex items-center gap-1">
            <Bomb size={12} />
            {minesRemaining}
          </span>
        </div>
        <span className="font-mono">{formatTime(elapsed)}</span>
      </div>
    </div>
  );
}
