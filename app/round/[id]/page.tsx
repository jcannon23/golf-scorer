"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { subscribeRound, subscribeScores, updateRound, deleteRound } from "@/lib/firestore";
import { Round } from "@/lib/types";
import {
  compute666Results,
  compute666SegmentPoints,
  computeChaChaResults,
  chaChaCount,
  netScoreForHole,
  strokesOnHole,
} from "@/lib/gameLogic";
import Link from "next/link";
import ScoreEntry from "@/components/ScoreEntry";
import SetupPanel from "@/components/SetupPanel";

export default function RoundPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const router = useRouter();

  const [round, setRound] = useState<Round | null>(null);
  const [scores, setScores] = useState<Record<string, Record<number, number>>>({});
  const [activeTab, setActiveTab] = useState<"scores" | "enter" | "setup">("scores");
  const [loading, setLoading] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!id) return;
    const unsubRound = subscribeRound(id, (r) => { setRound(r); setLoading(false); });
    const unsubScores = subscribeScores(id, setScores);
    return () => { unsubRound(); unsubScores(); };
  }, [id]);

  if (!user) { router.replace("/"); return null; }

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen"><p className="text-gray-600">Loading…</p></div>;
  }

  if (!round) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4">
        <p className="text-gray-700">Round not found.</p>
        <Link href="/" className="text-green-700 font-medium underline">Go home</Link>
      </div>
    );
  }

  const isOrganizer = round.createdBy === user.uid;

  return (
    <div className="max-w-lg mx-auto flex flex-col min-h-screen bg-gray-50">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-white border-b border-gray-200 px-4 pt-4 pb-0">
        <div className="flex items-center justify-between mb-2">
          <Link href="/" className="text-gray-700 text-sm font-medium">← Home</Link>
          <div className="flex items-center gap-2">
            {round.status === "active" && (
              <span className="flex items-center gap-1 text-xs text-green-700 font-semibold">
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                LIVE
              </span>
            )}
            {isOrganizer && round.status === "setup" && (
              <button onClick={() => updateRound(round.id, { status: "active" })}
                className="text-xs bg-green-600 text-white px-3 py-1.5 rounded-full font-semibold">
                Start Round
              </button>
            )}
            {isOrganizer && round.status === "active" && (
              <button onClick={() => updateRound(round.id, { status: "complete" })}
                className="text-xs bg-gray-700 text-white px-3 py-1.5 rounded-full font-semibold">
                End Round
              </button>
            )}
            {isOrganizer && (
              <button
                disabled={deleting}
                onClick={async () => {
                  if (!confirmDelete) { setConfirmDelete(true); return; }
                  setDeleting(true);
                  await deleteRound(round.id);
                  router.replace("/");
                }}
                className={`text-xs px-3 py-1.5 rounded-full font-semibold transition-colors ${
                  confirmDelete
                    ? "bg-red-600 text-white"
                    : "bg-gray-100 text-gray-700"
                }`}
              >
                {deleting ? "Deleting…" : confirmDelete ? "Confirm delete" : "Delete"}
              </button>
            )}
          </div>
        </div>
        <div className="mb-2">
          <h1 className="text-xl font-bold text-gray-900">{round.courseName}</h1>
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <span>{round.game === "6-6-6" ? "6-6-6" : "Cha-Cha-Cha"}</span>
            {round.tee && (
              <>
                <span>·</span>
                <TeeChip color={round.tee.color} />
                <span>Slope {round.tee.slope} / {round.tee.rating}</span>
              </>
            )}
            <span>·</span>
            <span>{new Date(round.date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
          </div>
        </div>

        <div className="flex border-b border-gray-200">
          {(["scores", "enter", ...(isOrganizer ? ["setup"] : [])] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab as typeof activeTab)}
              className={`flex-1 py-3 text-sm font-semibold capitalize transition-colors ${
                activeTab === tab ? "border-b-2 border-green-600 text-green-700" : "text-gray-500"
              }`}
            >
              {tab === "enter" ? "Enter Score" : tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4">
        {activeTab === "scores" && (
          round.game === "6-6-6"
            ? <Scoreboard666 round={round} scores={scores} />
            : <ScoreboardChaChaCha round={round} scores={scores} />
        )}
        {activeTab === "enter" && <ScoreEntry round={round} scores={scores} userId={user.uid} />}
        {activeTab === "setup" && isOrganizer && <SetupPanel round={round} />}
      </div>
    </div>
  );
}

function TeeChip({ color }: { color: string }) {
  const map: Record<string, string> = {
    black: "bg-gray-900 text-white",
    blue: "bg-blue-600 text-white",
    white: "bg-white text-gray-900 border border-gray-400",
    red: "bg-red-600 text-white",
    gold: "bg-yellow-500 text-white",
  };
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full font-semibold capitalize ${map[color] ?? ""}`}>{color}</span>
  );
}

// ─── 6-6-6 Scoreboard ────────────────────────────────────────────────────────

function Scoreboard666({ round, scores }: { round: Round; scores: Record<string, Record<number, number>> }) {
  const results = compute666Results(round, scores);
  const segments = compute666SegmentPoints(results);
  const getName = (uid: string) => round.players.find((p) => p.uid === uid)?.name ?? uid;

  return (
    <div className="space-y-4">
      {segments.map((seg, segIdx) => {
        const seg666 = round.segments?.[segIdx];
        if (!seg666) return null;
        const t1Name = seg666.team1.map(getName).join(" & ");
        const t2Name = seg666.team2.map(getName).join(" & ");

        return (
          <div key={segIdx} className="bg-white rounded-2xl overflow-hidden shadow-sm border border-gray-200">
            <div className="bg-gray-100 px-4 py-2">
              <span className="text-xs font-bold text-gray-700 uppercase">
                Segment {segIdx + 1} · Holes {seg666.startHole}–{seg666.endHole}
              </span>
            </div>

            <div className="px-4 py-3 space-y-2">
              {[
                { name: t1Name, pts: seg.team1Points },
                { name: t2Name, pts: seg.team2Points },
              ].map((team, ti) => (
                <div key={ti} className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-gray-900 truncate mr-2">{team.name}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="w-24 bg-gray-100 rounded-full h-2.5">
                      <div
                        className="h-2.5 bg-green-500 rounded-full transition-all"
                        style={{ width: `${Math.min((team.pts / 6) * 100, 100)}%` }}
                      />
                    </div>
                    <span className="text-sm font-bold text-gray-900 w-8 text-right">{team.pts}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-gray-100">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-gray-50">
                    <th className="px-3 py-2 text-left text-gray-700 font-semibold">Hole</th>
                    <th className="px-2 py-2 text-center text-gray-700 font-semibold">{seg666.team1.map(getName).map(n => n.split(" ")[0]).join("/")}</th>
                    <th className="px-2 py-2 text-center text-gray-700 font-semibold">{seg666.team2.map(getName).map(n => n.split(" ")[0]).join("/")}</th>
                    <th className="px-2 py-2 text-center text-gray-700 font-semibold">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {results
                    .filter((r) => r.hole >= seg666.startHole && r.hole <= seg666.endHole)
                    .map((r) => {
                      const par = round.tee?.pars[r.hole - 1] ?? 4;
                      return (
                        <tr key={r.hole} className="border-t border-gray-100">
                          <td className="px-3 py-2 text-gray-700 font-medium">
                            {r.hole}
                            {round.tee && <span className="text-gray-400 ml-1">(p{par})</span>}
                          </td>
                          <td className={`px-2 py-2 text-center font-mono font-semibold ${r.team1Wins ? "text-green-700" : "text-gray-700"}`}>
                            {r.team1.net ?? "–"}
                          </td>
                          <td className={`px-2 py-2 text-center font-mono font-semibold ${r.team2Wins ? "text-green-700" : "text-gray-700"}`}>
                            {r.team2.net ?? "–"}
                          </td>
                          <td className="px-2 py-2 text-center font-semibold">
                            {r.team1.net === null || r.team2.net === null ? (
                              <span className="text-gray-300">·</span>
                            ) : r.team1Wins ? (
                              <span className="text-green-700">W1</span>
                            ) : r.team2Wins ? (
                              <span className="text-blue-700">W2</span>
                            ) : (
                              <span className="text-gray-500">TIE</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}

      <IndividualScores round={round} scores={scores} />
    </div>
  );
}

// ─── Cha-Cha-Cha Scoreboard ───────────────────────────────────────────────────

function ScoreboardChaChaCha({ round, scores }: { round: Round; scores: Record<string, Record<number, number>> }) {
  const results = computeChaChaResults(round, scores);
  const getName = (uid: string) => round.players.find((p) => p.uid === uid)?.name ?? uid;

  const teamTotals = (round.teams ?? []).map((team) => {
    let total = 0;
    let holesScored = 0;
    for (const hr of results) {
      const tr = hr.teams.find((t) => t.teamId === team.id);
      if (tr?.teamScore !== null && tr?.teamScore !== undefined) {
        total += tr.teamScore;
        holesScored++;
      }
    }
    return { team, total, holesScored };
  }).sort((a, b) => a.total - b.total);

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl overflow-hidden shadow-sm border border-gray-200">
        <div className="bg-gray-100 px-4 py-2">
          <span className="text-xs font-bold text-gray-700 uppercase">Leaderboard (Net Total)</span>
        </div>
        <div className="divide-y divide-gray-100">
          {teamTotals.map((t, i) => (
            <div key={t.team.id} className="px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className={`text-xl font-bold ${i === 0 ? "text-yellow-500" : "text-gray-400"}`}>{i + 1}</span>
                <div>
                  <p className="font-bold text-gray-900">{t.team.name}</p>
                  <p className="text-xs text-gray-600">{t.team.playerUids.map(getName).join(", ")}</p>
                </div>
              </div>
              <div className="text-right">
                <p className="font-bold text-gray-900 text-lg">{t.holesScored > 0 ? t.total : "–"}</p>
                <p className="text-xs text-gray-600">{t.holesScored}/18 holes</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {[0, 1, 2].map((segIdx) => {
        const startHole = segIdx * 6 + 1;
        const endHole = startHole + 5;
        const count = chaChaCount(startHole);
        const segResults = results.filter((r) => r.hole >= startHole && r.hole <= endHole);

        return (
          <div key={segIdx} className="bg-white rounded-2xl overflow-hidden shadow-sm border border-gray-200">
            <div className="bg-gray-100 px-4 py-2">
              <span className="text-xs font-bold text-gray-700 uppercase">
                Holes {startHole}–{endHole} · {count} best ball{count > 1 ? "s" : ""} count
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-gray-50 border-t border-gray-100">
                    <th className="px-3 py-2 text-left text-gray-700 font-semibold">Hole</th>
                    {round.teams?.map((t) => (
                      <th key={t.id} className="px-2 py-2 text-center text-gray-700 font-semibold">{t.name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {segResults.map((hr) => {
                    const par = round.tee?.pars[hr.hole - 1] ?? 4;
                    const winner = hr.teams.reduce<typeof hr.teams[0] | null>((best, t) => {
                      if (t.teamScore === null) return best;
                      if (!best || best.teamScore === null || t.teamScore < best.teamScore) return t;
                      return best;
                    }, null);
                    return (
                      <tr key={hr.hole} className="border-t border-gray-100">
                        <td className="px-3 py-2 text-gray-700 font-medium">
                          {hr.hole}
                          {round.tee && <span className="text-gray-400 ml-1">(p{par})</span>}
                        </td>
                        {hr.teams.map((tr) => (
                          <td key={tr.teamId} className="px-2 py-2 text-center">
                            {tr.teamScore !== null ? (
                              <span className={`font-mono font-bold ${winner?.teamId === tr.teamId ? "text-green-700" : "text-gray-900"}`}>
                                {tr.teamScore}
                              </span>
                            ) : (
                              <span className="text-gray-300">–</span>
                            )}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}

      <IndividualScores round={round} scores={scores} />
    </div>
  );
}

// ─── Individual Scores ────────────────────────────────────────────────────────

function IndividualScores({ round, scores }: { round: Round; scores: Record<string, Record<number, number>> }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="bg-white rounded-2xl overflow-hidden shadow-sm border border-gray-200">
      <button
        onClick={() => setExpanded((e) => !e)}
        className="w-full bg-gray-100 px-4 py-3 flex items-center justify-between"
      >
        <span className="text-xs font-bold text-gray-700 uppercase">Individual Scores</span>
        <span className="text-gray-600 text-sm font-semibold">{expanded ? "▲" : "▼"}</span>
      </button>
      {expanded && (
        <div className="overflow-x-auto">
          <table className="w-full text-xs min-w-[500px]">
            <thead>
              <tr className="bg-gray-50 border-t border-gray-100">
                <th className="px-3 py-2 text-left text-gray-700 font-semibold sticky left-0 bg-gray-50">Player</th>
                {Array.from({ length: 18 }, (_, i) => (
                  <th key={i + 1} className={`px-1 py-2 text-center text-gray-700 font-semibold w-8 ${i === 8 ? "border-l border-gray-200" : ""}`}>
                    {i + 1}
                  </th>
                ))}
                <th className="px-2 py-2 text-center text-gray-700 font-semibold">Tot</th>
              </tr>
            </thead>
            <tbody>
              {round.players.map((player) => {
                const ps = scores[player.uid] ?? {};
                const total = Object.values(ps).reduce((s, g) => s + g, 0);
                const holesPlayed = Object.keys(ps).length;

                return (
                  <tr key={player.uid} className="border-t border-gray-100">
                    <td className="px-3 py-2 sticky left-0 bg-white">
                      <p className="font-bold text-gray-900 whitespace-nowrap">{player.name}</p>
                      <p className="text-gray-600">Hcp {player.handicap}</p>
                    </td>
                    {Array.from({ length: 18 }, (_, i) => {
                      const hole = i + 1;
                      const gross = ps[hole];
                      const net = gross !== undefined
                        ? netScoreForHole(gross, player.handicap, i, round.tee)
                        : undefined;
                      const par = round.tee?.pars[i] ?? 4;
                      const diff = gross !== undefined ? gross - par : null;
                      const strokes = round.tee
                        ? strokesOnHole(player.handicap, round.tee.handicapIndices[i], round.tee)
                        : 0;
                      return (
                        <td key={hole} className={`px-1 py-1 text-center ${i === 8 ? "border-l border-gray-200" : ""} ${strokes > 0 ? "bg-red-50" : ""}`}>
                          {/* Pop dot at top if player gets a stroke */}
                          {strokes > 0 && (
                            <div className="flex justify-center gap-px mb-0.5">
                              {Array.from({ length: strokes }).map((_, si) => (
                                <span key={si} className="w-1.5 h-1.5 rounded-full bg-red-500 inline-block" />
                              ))}
                            </div>
                          )}
                          {gross !== undefined ? (
                            <div>
                              <div className={`font-mono font-bold rounded px-0.5 ${
                                diff !== null && diff <= -2 ? "bg-yellow-100 text-yellow-800" :
                                diff === -1 ? "bg-red-100 text-red-700" :
                                diff === 0 ? "text-gray-900" :
                                diff === 1 ? "text-gray-700" :
                                "text-gray-500"
                              }`}>{gross}</div>
                              <div className="text-gray-500">{net}</div>
                            </div>
                          ) : (
                            <span className="text-gray-200">–</span>
                          )}
                        </td>
                      );
                    })}
                    <td className="px-2 py-2 text-center font-bold text-gray-900">
                      {holesPlayed > 0 ? total : "–"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
