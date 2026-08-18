import Link from "next/link";

export function Header() {
  return (
    <header className="border-b border-black/8 dark:border-white/8">
      <div className="mx-auto flex max-w-4xl items-center px-6 py-4">
        <Link href="/" className="text-lg font-semibold tracking-tight">
          zGames
        </Link>
      </div>
    </header>
  );
}
