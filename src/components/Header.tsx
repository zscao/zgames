import Link from "next/link";

export function Header() {
  return (
    <header className="sticky top-0 z-10 border-b border-black/8 bg-background/80 backdrop-blur-sm dark:border-white/8">
      <div className="mx-auto flex max-w-4xl items-center px-6 py-4">
        <Link
          href="/"
          className="text-2xl font-semibold tracking-tight"
        >
          <span className="text-primary">z</span>Games
        </Link>
      </div>
    </header>
  );
}
