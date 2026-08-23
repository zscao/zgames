"use client";

import { useEffect, useState } from "react";
import {
  Eraser,
  Lightbulb,
  PencilLine,
  RefreshCw,
  Trophy,
  Undo2,
  Wand2,
} from "lucide-react";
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
  type Board,
  type Difficulty,
  DIFFICULTIES,
  boxOf,
  colOf,
  conflictsAt,
  generatePuzzle,
  isSolved,
  rowOf,
  solve,
} from "./engine";

type Cell = {
  value: number;
  fixed: boolean;
  notes: boolean[];
};

type Snapshot = {
  cells: Cell[];
  mistakes: number;
};

type Status = "playing" | "solved" | "revealed";

const STATUS_INFO: Record<Status, { label: string; dotClassName: string }> = {
  playing: { label: "In progress", dotClassName: "bg-zinc-400" },
  solved: { label: "Solved", dotClassName: "bg-emerald-500" },
  revealed: { label: "Solution revealed", dotClassName: "bg-violet-500" },
};

const HISTORY_LIMIT = 100;
const EMPTY_NOTES = () => new Array(9).fill(false) as boolean[];

function emptyCells(): Cell[] {
  return Array.from({ length: 81 }, () => ({
    value: 0,
    fixed: false,
    notes: EMPTY_NOTES(),
  }));
}

function buildCells(puzzle: Board): Cell[] {
  return puzzle.map((value) => ({
    value,
    fixed: value !== 0,
    notes: EMPTY_NOTES(),
  }));
}

function cloneCells(cells: Cell[]): Cell[] {
  return cells.map((c) => ({ ...c, notes: [...c.notes] }));
}

function formatTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function GameBoard() {
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [cells, setCells] = useState<Cell[]>(emptyCells);
  const [solution, setSolution] = useState<Board>(() => new Array(81).fill(0));
  const [selected, setSelected] = useState<number | null>(null);
  const [notesMode, setNotesMode] = useState(false);
  const [mistakes, setMistakes] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [status, setStatus] = useState<Status>("playing");
  const [history, setHistory] = useState<Snapshot[]>([]);

  const newGame = (nextDifficulty: Difficulty) => {
    const generated = generatePuzzle(nextDifficulty);
    setDifficulty(nextDifficulty);
    setCells(buildCells(generated.puzzle));
    setSolution(generated.solution);
    setSelected(null);
    setNotesMode(false);
    setMistakes(0);
    setElapsed(0);
    setHistory([]);
    setStatus("playing");
  };

  // Generation uses Math.random, so it's deferred to a client-only effect
  // to keep the server-rendered markup (an empty grid) deterministic.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time client-only puzzle generation; must run after mount to keep SSR markup deterministic
    newGame("medium");
  }, []);

  useEffect(() => {
    if (status !== "playing") return;
    const id = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [status]);

  const finishIfSolved = (next: Cell[]) => {
    if (isSolved(next.map((c) => c.value))) {
      setStatus("solved");
      setSelected(null);
    }
  };

  const pushHistory = () => {
    setHistory((h) =>
      [...h, { cells: cloneCells(cells), mistakes }].slice(-HISTORY_LIMIT),
    );
  };

  const setDigit = (index: number, digit: number) => {
    const cell = cells[index];
    if (cell.fixed || status !== "playing") return;

    if (notesMode) {
      if (cell.value !== 0) return;
      pushHistory();
      const next = cloneCells(cells);
      next[index].notes[digit - 1] = !next[index].notes[digit - 1];
      setCells(next);
      return;
    }

    pushHistory();
    const next = cloneCells(cells);
    next[index].value = digit;
    next[index].notes = EMPTY_NOTES();
    setCells(next);
    if (solution[index] !== digit) {
      setMistakes((m) => m + 1);
    } else {
      finishIfSolved(next);
    }
  };

  const eraseCell = (index: number) => {
    const cell = cells[index];
    if (cell.fixed || status !== "playing") return;
    if (cell.value === 0 && cell.notes.every((n) => !n)) return;
    pushHistory();
    const next = cloneCells(cells);
    next[index].value = 0;
    next[index].notes = EMPTY_NOTES();
    setCells(next);
  };

  const undo = () => {
    if (history.length === 0 || status !== "playing") return;
    const prev = history[history.length - 1];
    setCells(prev.cells);
    setMistakes(prev.mistakes);
    setHistory((h) => h.slice(0, -1));
  };

  const hint = () => {
    if (selected === null || status !== "playing") return;
    const cell = cells[selected];
    if (cell.fixed || cell.value === solution[selected]) return;
    pushHistory();
    const next = cloneCells(cells);
    next[selected].value = solution[selected];
    next[selected].notes = EMPTY_NOTES();
    setCells(next);
    finishIfSolved(next);
  };

  const solvePuzzle = () => {
    if (status !== "playing") return;
    // Try solving from the board exactly as it stands; if the player's own
    // entries have made that impossible, fall back to solving from just
    // the original givens (always solvable, since generation guarantees a
    // unique solution).
    const fromCurrent = solve(cells.map((c) => c.value));
    const fromGivens =
      fromCurrent ??
      solve(cells.map((c) => (c.fixed ? c.value : 0)));
    if (!fromGivens) return;
    pushHistory();
    const next = cells.map((c, i) => ({
      value: fromGivens[i],
      fixed: c.fixed,
      notes: EMPTY_NOTES(),
    }));
    setCells(next);
    // Revealing the answer isn't the same as solving it yourself, so this
    // gets its own status rather than the "Solved!" celebration.
    setStatus("revealed");
    setSelected(null);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (status !== "playing") return;

      if (/^[1-9]$/.test(e.key)) {
        if (selected === null) return;
        e.preventDefault();
        setDigit(selected, Number(e.key));
        return;
      }
      if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") {
        if (selected === null) return;
        e.preventDefault();
        eraseCell(selected);
        return;
      }
      if (e.key.toLowerCase() === "n") {
        setNotesMode((m) => !m);
        return;
      }

      const deltas: Record<string, [number, number]> = {
        ArrowUp: [-1, 0],
        ArrowDown: [1, 0],
        ArrowLeft: [0, -1],
        ArrowRight: [0, 1],
      };
      const delta = deltas[e.key];
      if (!delta) return;
      e.preventDefault();
      const base = selected ?? 0;
      const row = Math.min(8, Math.max(0, rowOf(base) + delta[0]));
      const col = Math.min(8, Math.max(0, colOf(base) + delta[1]));
      setSelected(row * 9 + col);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, cells, status, notesMode]);

  const board = cells.map((c) => c.value);
  const conflictIndices = new Set<number>();
  for (let i = 0; i < 81; i++) {
    if (board[i] === 0) continue;
    if (conflictsAt(board, i).size > 0) conflictIndices.add(i);
  }

  const digitCounts = new Array(10).fill(0);
  for (const c of cells) if (c.value) digitCounts[c.value]++;

  const selectedRow = selected !== null ? rowOf(selected) : null;
  const selectedCol = selected !== null ? colOf(selected) : null;
  const selectedBox = selected !== null ? boxOf(selected) : null;
  const selectedValue = selected !== null ? cells[selected].value : 0;

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex w-full max-w-md flex-wrap items-center justify-between gap-2">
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
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="rounded-full text-destructive hover:text-destructive"
            onClick={() => selected !== null && eraseCell(selected)}
            disabled={selected === null || status !== "playing"}
            title="Erase"
            aria-label="Erase"
          >
            <Eraser size={16} />
          </Button>
          <Button
            type="button"
            variant={notesMode ? "default" : "ghost"}
            size="icon"
            className={cn(
              "rounded-full",
              !notesMode && "text-primary hover:text-primary",
            )}
            onClick={() => setNotesMode((m) => !m)}
            disabled={status !== "playing"}
            title="Toggle notes"
            aria-label="Toggle notes"
          >
            <PencilLine size={16} />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="rounded-full text-amber-600 hover:text-amber-600 dark:text-amber-500 dark:hover:text-amber-500"
            onClick={hint}
            disabled={
              selected === null ||
              status !== "playing" ||
              cells[selected]?.fixed ||
              cells[selected]?.value === solution[selected]
            }
            title="Hint"
            aria-label="Hint"
          >
            <Lightbulb size={16} />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="rounded-full text-violet-600 hover:text-violet-600 dark:text-violet-400 dark:hover:text-violet-400"
            onClick={solvePuzzle}
            disabled={status !== "playing"}
            title="Solve"
            aria-label="Solve"
          >
            <Wand2 size={16} />
          </Button>
        </div>
      </div>

      <div className="grid w-full max-w-md grid-cols-9 gap-1.5">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
          <Button
            key={d}
            type="button"
            variant="outline"
            className="aspect-square h-auto rounded-lg border-blue-500/20 bg-blue-500/10 text-base text-blue-600 hover:bg-blue-500/20 dark:border-blue-400/30 dark:bg-blue-400/15 dark:text-blue-400 dark:hover:bg-blue-400/25"
            onClick={() => selected !== null && setDigit(selected, d)}
            disabled={
              selected === null || digitCounts[d] >= 9 || status !== "playing"
            }
          >
            {d}
          </Button>
        ))}
      </div>

      <div className="relative w-full max-w-md">
        <div
          className="mx-auto grid aspect-square w-full grid-cols-9 grid-rows-9 overflow-hidden rounded-lg border border-black/8 select-none dark:border-white/8"
          role="grid"
          aria-label="Sudoku board"
        >
          {cells.map((cell, i) => {
            const row = rowOf(i);
            const col = colOf(i);
            const box = boxOf(i);
            const isSelected = selected === i;
            const isPeer =
              selected !== null &&
              !isSelected &&
              (row === selectedRow || col === selectedCol || box === selectedBox);
            const isSameValue =
              !isSelected &&
              selectedValue !== 0 &&
              cell.value === selectedValue;
            const isConflict = conflictIndices.has(i);

            let bg = "";
            if (isSelected) bg = "bg-primary/20";
            else if (isSameValue) bg = "bg-primary/10";
            else if (isPeer) bg = "bg-primary/5 dark:bg-primary/10";
            else if (cell.fixed) bg = "bg-black/8 dark:bg-white/10";

            return (
              <button
                key={i}
                type="button"
                role="gridcell"
                aria-selected={isSelected}
                onClick={() => status !== "solved" && setSelected(i)}
                className={cn(
                  "flex items-center justify-center border-black/8 text-base transition-colors sm:text-lg dark:border-white/8",
                  col === 0 ? "" : "border-l",
                  row === 0 ? "" : "border-t",
                  (col === 2 || col === 5) &&
                    "border-r-2 border-r-black/25 dark:border-r-white/25",
                  (row === 2 || row === 5) &&
                    "border-b-2 border-b-black/25 dark:border-b-white/25",
                  bg,
                )}
              >
                {cell.value !== 0 ? (
                  <span
                    className={cn(
                      "font-medium",
                      cell.fixed
                        ? "text-foreground font-semibold"
                        : "text-primary",
                      isConflict && "text-destructive",
                    )}
                  >
                    {cell.value}
                  </span>
                ) : (
                  <div className="grid h-full w-full grid-cols-3 grid-rows-3 p-px text-[8px] leading-none text-zinc-400 sm:text-[10px] dark:text-zinc-500">
                    {cell.notes.map((on, ni) => (
                      <span key={ni} className="flex items-center justify-center">
                        {on ? ni + 1 : ""}
                      </span>
                    ))}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {status === "solved" && (
          <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-background/90 backdrop-blur-sm">
            <div className="flex flex-col items-center gap-2 text-center">
              <Trophy size={32} className="text-primary" />
              <p className="text-lg font-semibold">Solved!</p>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                {formatTime(elapsed)} · {mistakes} mistake
                {mistakes === 1 ? "" : "s"}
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

      <div className="flex w-full max-w-md flex-wrap items-center justify-between gap-2 text-sm text-zinc-500 dark:text-zinc-400">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-black/8 px-2.5 py-1 dark:border-white/8">
            <span
              className={`h-1.5 w-1.5 rounded-full ${STATUS_INFO[status].dotClassName}`}
            />
            {STATUS_INFO[status].label}
          </span>
          <span>{mistakes} mistakes</span>
        </div>
        <span className="font-mono">{formatTime(elapsed)}</span>
      </div>
    </div>
  );
}
