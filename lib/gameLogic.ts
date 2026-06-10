import { Player, Round, TeeData } from "./types";

// Course handicap from index: USGA formula
export function courseHandicap(handicapIndex: number, tee: TeeData): number {
  return Math.round(handicapIndex * (tee.slope / 113));
}

// Strokes a player receives on a specific hole (0, 1, or 2)
export function strokesOnHole(handicapIndex: number, holeHandicapIndex: number, tee: TeeData): number {
  const ch = courseHandicap(handicapIndex, tee);
  if (ch <= 0) return 0;
  // Every hole with difficulty index <= ch gets 1 stroke; if ch > 18 wrap around
  let strokes = 0;
  if (holeHandicapIndex <= ch) strokes += 1;
  if (holeHandicapIndex <= ch - 18) strokes += 1;
  return strokes;
}

// Net score for a player on a specific hole
export function netScoreForHole(
  gross: number,
  playerHandicap: number,
  holeIndex: number, // 0-based (hole 1 = index 0)
  tee?: TeeData
): number {
  if (!tee) {
    // No tee data: simple flat handicap distribution
    return gross - Math.round(playerHandicap / 18);
  }
  const strokes = strokesOnHole(playerHandicap, tee.handicapIndices[holeIndex], tee);
  return gross - strokes;
}

// Simple net used when tee data isn't available (fallback)
export function simpleNetScore(gross: number, handicap: number): number {
  return gross - Math.round(handicap);
}

export function holeSegment(hole: number): number {
  if (hole <= 6) return 0;
  if (hole <= 12) return 1;
  return 2;
}

export function chaChaCount(hole: number): number {
  if (hole <= 6) return 1;
  if (hole <= 12) return 2;
  return 3;
}

export interface HoleResult666 {
  hole: number;
  team1: { playerUids: string[]; gross: number | null; net: number | null };
  team2: { playerUids: string[]; gross: number | null; net: number | null };
  team1Wins: boolean | null;
  team2Wins: boolean | null;
}

export function compute666Results(
  round: Round,
  allScores: Record<string, Record<number, number>>
): HoleResult666[] {
  if (!round.segments) return [];
  const results: HoleResult666[] = [];

  for (let hole = 1; hole <= 18; hole++) {
    const segIdx = holeSegment(hole);
    const seg = round.segments[segIdx];
    if (!seg) continue;

    const getBest = (uids: string[]) => {
      let bestNet: number | null = null;
      let bestGross: number | null = null;
      for (const uid of uids) {
        const gross = allScores[uid]?.[hole] ?? null;
        if (gross === null) continue;
        const player = round.players.find((p) => p.uid === uid);
        if (!player) continue;
        const net = netScoreForHole(gross, player.handicap, hole - 1, round.tee);
        if (bestNet === null || net < bestNet) {
          bestNet = net;
          bestGross = gross;
        }
      }
      return { gross: bestGross, net: bestNet };
    };

    const t1 = getBest(seg.team1);
    const t2 = getBest(seg.team2);

    let team1Wins: boolean | null = null;
    let team2Wins: boolean | null = null;
    if (t1.net !== null && t2.net !== null) {
      if (t1.net < t2.net) team1Wins = true;
      else if (t2.net < t1.net) team2Wins = true;
    }

    results.push({
      hole,
      team1: { playerUids: seg.team1, ...t1 },
      team2: { playerUids: seg.team2, ...t2 },
      team1Wins,
      team2Wins,
    });
  }

  return results;
}

export interface HoleResultChaChaCha {
  hole: number;
  teams: {
    teamId: string;
    teamName: string;
    individualScores: { playerUid: string; gross: number | null; net: number | null }[];
    teamScore: number | null;
    teamGross: number | null;
    count: number;
  }[];
}

export function computeChaChaResults(
  round: Round,
  allScores: Record<string, Record<number, number>>
): HoleResultChaChaCha[] {
  if (!round.teams) return [];
  const results: HoleResultChaChaCha[] = [];

  for (let hole = 1; hole <= 18; hole++) {
    const count = chaChaCount(hole);

    const teamResults = round.teams.map((team) => {
      const individualScores = team.playerUids.map((uid) => {
        const gross = allScores[uid]?.[hole] ?? null;
        const player = round.players.find((p) => p.uid === uid);
        const net = gross !== null && player
          ? netScoreForHole(gross, player.handicap, hole - 1, round.tee)
          : null;
        return { playerUid: uid, gross, net };
      });

      const withNet = individualScores
        .filter((s) => s.net !== null)
        .sort((a, b) => (a.net as number) - (b.net as number));

      const best = withNet.slice(0, count);
      const teamScore = best.length === count ? best.reduce((s, x) => s + (x.net as number), 0) : null;
      const teamGross = best.length === count ? best.reduce((s, x) => s + (x.gross as number), 0) : null;

      return { teamId: team.id, teamName: team.name, individualScores, teamScore, teamGross, count };
    });

    results.push({ hole, teams: teamResults });
  }

  return results;
}

export function compute666SegmentPoints(results: HoleResult666[]): {
  segment: number;
  startHole: number;
  endHole: number;
  team1Points: number;
  team2Points: number;
}[] {
  return [0, 1, 2].map((segIdx) => {
    const startHole = segIdx * 6 + 1;
    const endHole = startHole + 5;
    const segResults = results.filter((r) => r.hole >= startHole && r.hole <= endHole);

    let t1 = 0;
    let t2 = 0;
    for (const r of segResults) {
      if (r.team1Wins) t1 += 1;
      else if (r.team2Wins) t2 += 1;
      else if (r.team1.net !== null && r.team2.net !== null) {
        t1 += 0.5;
        t2 += 0.5;
      }
    }

    return { segment: segIdx + 1, startHole, endHole, team1Points: t1, team2Points: t2 };
  });
}
