import type { GameSummary, Sport } from "./types";

type DuplicateGameSummary = {
  id: string;
  sport: Sport;
};

const duplicateSummary: DuplicateGameSummary = { id: "1", sport: "NFL" };

export const summary: GameSummary = duplicateSummary;

