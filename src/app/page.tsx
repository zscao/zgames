import Link from "next/link";
import { games } from "@/lib/games";

export default function Home() {
  return (
    <div className="mx-auto w-full max-w-4xl flex-1 px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Games</h1>
      <p className="mt-2 text-zinc-600 dark:text-zinc-400">
        A growing collection of small, fun games to play in the browser.
      </p>

      {games.length === 0 ? (
        <p className="mt-12 text-zinc-500 dark:text-zinc-400">
          No games yet — check back soon.
        </p>
      ) : (
        <ul className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {games.map((game) => (
            <li key={game.slug}>
              <Link
                href={`/games/${game.slug}`}
                className="block rounded-lg border border-black/8 p-4 transition-colors hover:bg-black/4 dark:border-white/8 dark:hover:bg-[#1a1a1a]"
              >
                <h2 className="font-medium">{game.title}</h2>
                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                  {game.description}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
