export type Game = {
  slug: string;
  title: string;
  description: string;
  image: string;
};

export const games: Game[] = [
  {
    slug: "game-of-life",
    title: "Conway's Game of Life",
    description: "A zero-player cellular automaton — watch patterns evolve.",
    image: "/games/game-of-life.svg",
  },
  {
    slug: "sudoku",
    title: "Sudoku",
    description:
      "The classic 9×9 number puzzle, from easy to master difficulty.",
    image: "/games/sudoku.svg",
  },
  {
    slug: "zen-mines",
    title: "ZenMines",
    description:
      "A minimalist take on the classic — clear the board, first click always safe.",
    image: "/games/zen-mines.svg",
  },
  {
    slug: "zen-2048",
    title: "Zen 2048",
    description:
      "Slide and merge matching tiles to reach 2048 — arrow keys or swipe.",
    image: "/games/zen-2048.svg",
  },
];
