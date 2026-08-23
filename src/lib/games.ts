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
];
