import Link from "next/link";
import { GameCanvas } from "./GameCanvas";

export default function GameOfLifePage() {
  return (
    <div className="mx-auto w-full max-w-4xl flex-1 px-6 py-16">
      <Link
        href="/"
        className="text-sm text-zinc-500 hover:underline dark:text-zinc-400"
      >
        ← All games
      </Link>

      <h1 className="mt-4 text-3xl font-semibold tracking-tight">
        Conway&apos;s Game of Life
      </h1>
      <p className="mt-2 text-zinc-600 dark:text-zinc-400">
        A zero-player cellular automaton. Any live cell with 2–3 live
        neighbors survives, any dead cell with exactly 3 live neighbors comes
        alive, and every other cell dies or stays dead.
      </p>

      <div className="mt-10">
        <GameCanvas />
      </div>
    </div>
  );
}
