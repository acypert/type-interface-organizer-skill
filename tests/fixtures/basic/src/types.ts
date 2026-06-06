export type Sport = "NFL" | "NBA" | "MLB";

export interface GameSummary {
  id: string;
  sport: Sport;
}

interface InternalDuplicate {
  id: string;
  sport: Sport;
}

