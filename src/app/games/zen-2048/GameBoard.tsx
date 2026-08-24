"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Frown,
  RefreshCw,
  Trophy,
  Undo2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  type Board,
  type Direction,
  canMove,
  hasWon,
  move,
  newBoard,
  spawnTile,
} from "./engine";

type Status = "playing" | "won" | "over";

const STATUS_INFO: Record<Status, { label: string; dotClassName: string }> = {
  playing: { label: "In progress", dotClassName: "bg-zinc-400" },
  won: { label: "2048!", dotClassName: "bg-emerald-500" },
  over: { label: "Game over", dotClassName: "bg-destructive" },
};

const TILE_STYLES: Record<number, string> = {
  2: "bg-black/8 text-foreground dark:bg-white/10",
  4: "bg-black/14 text-foreground dark:bg-white/16",
  8: "bg-blue-500/20 text-blue-700 dark:bg-blue-400/25 dark:text-blue-200",
  16: "bg-blue-500/30 text-blue-800 dark:bg-blue-400/35 dark:text-blue-100",
  32: "bg-cyan-500/30 text-cyan-800 dark:bg-cyan-400/35 dark:text-cyan-100",
  64: "bg-cyan-500/40 text-cyan-900 dark:bg-cyan-400/45 dark:text-cyan-50",
  128: "bg-amber-500/30 text-amber-800 dark:bg-amber-400/35 dark:text-amber-100",
  256: "bg-amber-500/40 text-amber-900 dark:bg-amber-400/45 dark:text-amber-50",
  512: "bg-violet-500/35 text-violet-900 dark:bg-violet-400/40 dark:text-violet-50",
  1024: "bg-violet-500/50 text-violet-950 dark:bg-violet-400/55 dark:text-white",
};
const WIN_TILE_STYLE = "bg-primary text-primary-foreground";

const HISTORY_LIMIT = 100;

function tileStyle(value: number): string {
  if (value >= 2048) return WIN_TILE_STYLE;
  return TILE_STYLES[value] ?? WIN_TILE_STYLE;
}

function tileTextSize(value: number): string {
  const digits = String(value).length;
  if (digits <= 2) return "text-2xl sm:text-3xl";
  if (digits === 3) return "text-xl sm:text-2xl";
  if (digits === 4) return "text-lg sm:text-xl";
  return "text-sm sm:text-base";
}

type Snapshot = { board: Board; score: number };

export function GameBoard() {
  const [board, setBoard] = useState<Board>(() => new Array(16).fill(0));
  const [score, setScore] = useState(0);
  const [status, setStatus] = useState<Status>("playing");
  const [wonAcknowledged, setWonAcknowledged] = useState(false);
  const [history, setHistory] = useState<Snapshot[]>([]);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  const newGame = () => {
    setBoard(newBoard());
    setScore(0);
    setStatus("playing");
    setWonAcknowledged(false);
    setHistory([]);
  };

  // Tile spawning uses Math.random, so it's deferred to a client-only
  // effect to keep the server-rendered markup (an empty grid) deterministic.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time client-only board generation; must run after mount to keep SSR markup deterministic
    newGame();
  }, []);

  const applyMove = (direction: Direction) => {
    if (status !== "playing") return;
    const result = move(board, direction);
    if (!result.moved) return;

    setHistory((h) => [...h, { board, score }].slice(-HISTORY_LIMIT));
    const next = spawnTile(result.board);
    setBoard(next);
    setScore((s) => s + result.gained);

    if (!canMove(next)) {
      setStatus("over");
    } else if (!wonAcknowledged && hasWon(next)) {
      setStatus("won");
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const directions: Record<string, Direction> = {
        ArrowUp: "up",
        ArrowDown: "down",
        ArrowLeft: "left",
        ArrowRight: "right",
      };
      const direction = directions[e.key];
      if (!direction) return;
      e.preventDefault();
      applyMove(direction);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board, status, wonAcknowledged]);

  const handleTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touchStart.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    if (Math.max(absX, absY) < 24) return;
    if (absX > absY) applyMove(dx > 0 ? "right" : "left");
    else applyMove(dy > 0 ? "down" : "up");
  };

  const undo = () => {
    if (history.length === 0 || status !== "playing") return;
    const prev = history[history.length - 1];
    setBoard(prev.board);
    setScore(prev.score);
    setHistory((h) => h.slice(0, -1));
  };

  const keepGoing = () => {
    setWonAcknowledged(true);
    setStatus("playing");
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex w-full max-w-md flex-wrap items-center justify-between gap-2">
        <Button
          type="button"
          variant="default"
          size="sm"
          className="rounded-full"
          onClick={newGame}
        >
          <RefreshCw size={14} />
          New Game
        </Button>
        <div className="flex items-center gap-2">
          <div className="flex flex-col items-center rounded-lg bg-black/5 px-3 py-1 leading-tight dark:bg-white/5">
            <span className="text-[10px] font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
              Score
            </span>
            <span className="font-mono text-sm font-semibold">{score}</span>
          </div>
          <div className="flex items-center gap-1 rounded-full border border-black/8 p-1 dark:border-white/8">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="rounded-full text-sky-600 hover:text-sky-600 dark:text-sky-400 dark:hover:text-sky-400"
              onClick={undo}
              disabled={history.length === 0 || status !== "playing"}
              title="Undo"
              aria-label="Undo"
            >
              <Undo2 size={16} />
            </Button>
          </div>
        </div>
      </div>

      <div
        className="grid w-33 grid-cols-3 grid-rows-3 gap-1.5"
        aria-label="Move controls"
      >
        <span />
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="rounded-lg"
          onClick={() => applyMove("up")}
          disabled={status !== "playing"}
          title="Move up"
          aria-label="Move up"
        >
          <ArrowUp size={16} />
        </Button>
        <span />
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="rounded-lg"
          onClick={() => applyMove("left")}
          disabled={status !== "playing"}
          title="Move left"
          aria-label="Move left"
        >
          <ArrowLeft size={16} />
        </Button>
        <span />
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="rounded-lg"
          onClick={() => applyMove("right")}
          disabled={status !== "playing"}
          title="Move right"
          aria-label="Move right"
        >
          <ArrowRight size={16} />
        </Button>
        <span />
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="rounded-lg"
          onClick={() => applyMove("down")}
          disabled={status !== "playing"}
          title="Move down"
          aria-label="Move down"
        >
          <ArrowDown size={16} />
        </Button>
        <span />
      </div>

      <div className="relative w-full max-w-md">
        <div
          className="mx-auto grid aspect-square w-full grid-cols-4 grid-rows-4 gap-[6px] touch-none rounded-lg border border-black/10 bg-black/5 p-[6px] select-none dark:border-white/10 dark:bg-white/5"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          role="grid"
          aria-label="2048 board"
        >
          {board.map((value, i) => (
            <div
              key={i}
              role="gridcell"
              className={cn(
                "flex items-center justify-center rounded-[5px] font-bold transition-colors",
                value === 0
                  ? "bg-black/3 dark:bg-white/4"
                  : cn("animate-in zoom-in-75 duration-150", tileStyle(value), tileTextSize(value)),
              )}
            >
              {value !== 0 ? value : null}
            </div>
          ))}
        </div>

        {status !== "playing" && (
          <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-background/90 backdrop-blur-sm">
            <div className="flex flex-col items-center gap-2 text-center">
              {status === "won" ? (
                <>
                  <Trophy size={32} className="text-primary" />
                  <p className="text-lg font-semibold">2048!</p>
                </>
              ) : (
                <>
                  <Frown size={32} className="text-destructive" />
                  <p className="text-lg font-semibold">Game over</p>
                </>
              )}
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                Score: {score}
              </p>
              <div className="mt-2 flex gap-2">
                {status === "won" && (
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-full"
                    onClick={keepGoing}
                  >
                    Keep going
                  </Button>
                )}
                <Button type="button" className="rounded-full" onClick={newGame}>
                  <RefreshCw size={14} />
                  New Game
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="flex w-full max-w-md flex-wrap items-center justify-between gap-2 text-sm text-zinc-500 dark:text-zinc-400">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-black/8 px-2.5 py-1 dark:border-white/8">
          <span
            className={`h-1.5 w-1.5 rounded-full ${STATUS_INFO[status].dotClassName}`}
          />
          {STATUS_INFO[status].label}
        </span>
        <span>Use the arrows, arrow keys, or swipe to move.</span>
      </div>
    </div>
  );
}
