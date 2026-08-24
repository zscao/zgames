import Link from "next/link";
import { GameBoard } from "./GameBoard";

export default function Zen2048Page() {
  return (
    <div className="mx-auto w-full max-w-4xl flex-1 px-6 py-16">
      <Link
        href="/"
        className="text-sm text-zinc-500 hover:underline dark:text-zinc-400"
      >
        ← All games
      </Link>

      <h1 className="mt-4 text-3xl font-semibold tracking-tight">
        Zen 2048
      </h1>
      <p className="mt-2 text-zinc-600 dark:text-zinc-400">
        Slide tiles with the arrow keys, or swipe on touch devices. Matching
        tiles merge into their sum, and a new tile drops in after every move.
      </p>
      <p className="mt-2 text-zinc-600 dark:text-zinc-400">
        Reach the 2048 tile to win — or keep going for a higher score.
      </p>

      <div className="mt-10">
        <GameBoard />
      </div>
    </div>
  );
}
