import type { GameSummary } from "./types";

const defaultSport: "NFL" | "NBA" | "MLB" = "NFL";

function loadGames(sport: "MLB" | "NBA" | "NFL"): GameSummary[] {
  return [{ id: "1", sport }];
}

export function exportedLoader(sport: "NFL" | "NBA" | "MLB"): GameSummary[] {
  return loadGames(sport);
}

type LocalGame = {
  id: string;
  sport: "NFL" | "NBA" | "MLB";
};

export const first: LocalGame = { id: "1", sport: defaultSport };

