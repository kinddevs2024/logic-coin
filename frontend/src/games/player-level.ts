import type { GamesProgress } from "./progress-store";

export function playerLevel(games: GamesProgress) {
  return Math.min(20, Object.values(games).filter((game) => (game?.plays ?? 0) > 0).length);
}
