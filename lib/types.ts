export type GameType = "6-6-6" | "cha-cha-cha";
export type TeeColor = "black" | "blue" | "white" | "red" | "gold";

export interface Player {
  uid: string;
  name: string;
  email: string;
  handicap: number; // handicap index (e.g. 12.4)
}

export interface Team {
  id: string;
  name: string;
  playerUids: string[];
}

export interface TeeData {
  color: TeeColor;
  slope: number;       // e.g. 128
  rating: number;      // e.g. 71.4
  pars: number[];      // 18 values, index 0 = hole 1
  handicapIndices: number[]; // 18 values (1–18 difficulty), index 0 = hole 1
}

// 6-6-6: three segments, each with two 2-player teams
// Firestore doesn't support nested arrays so we use team1 / team2 flat fields
export interface Segment666 {
  startHole: number; // 1, 7, or 13
  endHole: number;   // 6, 12, or 18
  team1: string[];   // player uids
  team2: string[];   // player uids
}

export interface Round {
  id: string;
  createdBy: string; // uid
  createdByName: string;
  game: GameType;
  courseName: string;
  date: string; // ISO date string
  status: "setup" | "active" | "complete";
  players: Player[];
  tee?: TeeData;

  // 6-6-6 specific
  segments?: Segment666[];

  // cha-cha-cha specific
  teams?: Team[];
}

export interface ScoreEntry {
  roundId: string;
  playerUid: string;
  hole: number;
  gross: number;
}
