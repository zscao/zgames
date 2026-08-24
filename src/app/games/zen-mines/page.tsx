import Link from "next/link";
import { GameBoard } from "./GameBoard";

export default function ZenMinesPage() {
  return (
    <div className="mx-auto w-full max-w-4xl flex-1 px-6 py-16">
      <Link
        href="/"
        className="text-sm text-zinc-500 hover:underline dark:text-zinc-400"
      >
        ← All games
      </Link>

      <h1 className="mt-4 text-3xl font-semibold tracking-tight">
        ZenMines
      </h1>
      <p className="mt-2 text-zinc-600 dark:text-zinc-400">
        Clear the board without detonating a mine. Each revealed number tells
        you how many mines are hiding in its eight neighboring cells.
      </p>
      <p className="mt-2 text-zinc-600 dark:text-zinc-400">
        Pick a difficulty to start. Click a cell to reveal it — your first
        click is always safe and opens up some space to work with.
        Right-click, or toggle flag mode below the board, to mark a cell you
        suspect hides a mine.
      </p>

      <div className="mt-10">
        <GameBoard />
      </div>
    </div>
  );
}
