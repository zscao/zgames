import Link from "next/link";
import { GameBoard } from "./GameBoard";

export default function SudokuPage() {
  return (
    <div className="mx-auto w-full max-w-4xl flex-1 px-6 py-16">
      <Link
        href="/"
        className="text-sm text-zinc-500 hover:underline dark:text-zinc-400"
      >
        ← All games
      </Link>

      <h1 className="mt-4 text-3xl font-semibold tracking-tight">Sudoku</h1>
      <p className="mt-2 text-zinc-600 dark:text-zinc-400">
        Fill the 9×9 grid so every row, column, and 3×3 box contains the
        digits 1–9 exactly once.
      </p>
      <p className="mt-2 text-zinc-600 dark:text-zinc-400">
        Pick a difficulty to start. Click or tap a cell, then type a number
        or use the keypad below the board — arrow keys move the selection,
        and{" "}
        <kbd className="rounded border border-black/15 bg-black/4 px-1 py-0.5 font-mono text-xs dark:border-white/15 dark:bg-white/6">
          N
        </kbd>{" "}
        toggles pencil-mark notes.
      </p>

      <div className="mt-10">
        <GameBoard />
      </div>
    </div>
  );
}
