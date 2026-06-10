"use client";

import { useState } from "react";
import { Round, Segment666, Team, TeeData } from "@/lib/types";
import { updateRound } from "@/lib/firestore";
import CourseSearch from "./CourseSearch";

interface Props {
  round: Round;
}

const TEE_BG: Record<string, string> = {
  black: "bg-gray-900 text-white",
  blue: "bg-blue-600 text-white",
  white: "bg-white text-gray-900 border border-gray-400",
  red: "bg-red-600 text-white",
  gold: "bg-yellow-500 text-white",
};

export default function SetupPanel({ round }: Props) {
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  const [segments, setSegments] = useState<Segment666[]>(
    round.segments ?? [
      { startHole: 1, endHole: 6, team1: [], team2: [] },
      { startHole: 7, endHole: 12, team1: [], team2: [] },
      { startHole: 13, endHole: 18, team1: [], team2: [] },
    ]
  );
  const [teams, setTeams] = useState<Team[]>(round.teams ?? []);

  // Tee state
  const [showTeeSearch, setShowTeeSearch] = useState(false);
  const [pendingTees, setPendingTees] = useState<TeeData[]>([]);
  const [pendingTee, setPendingTee] = useState<TeeData | null>(null);
  const [savingTee, setSavingTee] = useState(false);
  const [teeSaved, setTeeSaved] = useState(false);

  const handleCourseSelected = (_name: string, tees: TeeData[]) => {
    if (tees.length > 0) {
      setPendingTees(tees);
      setPendingTee(tees[0]);
    }
  };

  const handleSaveTee = async () => {
    if (!pendingTee) return;
    setSavingTee(true);
    try {
      await updateRound(round.id, { tee: pendingTee });
      setTeeSaved(true);
      setShowTeeSearch(false);
      setTimeout(() => setTeeSaved(false), 2000);
    } catch (err) {
      setError(`Failed to save tee: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSavingTee(false);
    }
  };

  const handleSave = async () => {
    setError("");
    setSaving(true);
    try {
      if (round.game === "6-6-6") {
        await updateRound(round.id, { segments });
      } else {
        await updateRound(round.id, { teams });
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      setError(`Save failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSaving(false);
    }
  };

  const teeSection = (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-200">
      <div className="bg-gray-100 px-4 py-2 flex items-center justify-between rounded-t-2xl">
        <span className="text-xs font-bold text-gray-700 uppercase">Tees</span>
        <button
          onClick={() => { setShowTeeSearch((v) => !v); setPendingTee(null); setPendingTees([]); }}
          className="text-xs font-bold text-green-700 hover:text-green-900"
        >
          {showTeeSearch ? "Cancel" : "Change"}
        </button>
      </div>

      <div className="px-4 py-3">
        {/* Current tee */}
        {round.tee ? (
          <div className="flex items-center gap-3">
            <span className={`text-sm font-bold px-3 py-1.5 rounded-full capitalize ${TEE_BG[round.tee.color] ?? "bg-gray-100 text-gray-900"}`}>
              {round.tee.color}
            </span>
            <span className="text-sm text-gray-700 font-medium">
              Slope {round.tee.slope} · Rating {round.tee.rating}
            </span>
            {teeSaved && <span className="text-sm text-green-700 font-bold ml-auto">✓ Saved</span>}
          </div>
        ) : (
          <p className="text-sm text-gray-700">No tee data — net scores use flat handicap estimate.</p>
        )}

        {/* Tee search */}
        {showTeeSearch && (
          <div className="mt-4 space-y-3">
            <CourseSearch onCourseSelected={handleCourseSelected} hideTeeSelector />

            {pendingTees.length > 1 && (
              <div>
                <p className="text-sm font-bold text-gray-900 mb-2">Select tee</p>
                <div className="flex flex-wrap gap-2">
                  {pendingTees.map((t, i) => (
                    <button
                      key={i}
                      onClick={() => setPendingTee(t)}
                      className={`px-3 py-2 rounded-xl text-sm font-bold border-2 transition-all ${TEE_BG[t.color] ?? "bg-gray-100 text-gray-900 border-gray-300"} ${
                        pendingTee === t ? "ring-2 ring-offset-1 ring-green-500 scale-105" : "opacity-75"
                      }`}
                    >
                      {t.color.charAt(0).toUpperCase() + t.color.slice(1)}
                      <span className={`block text-xs mt-0.5 ${t.color === "white" ? "text-gray-600" : "opacity-80"}`}>
                        {t.slope} / {t.rating}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {pendingTee && (
              <button
                onClick={handleSaveTee}
                disabled={savingTee}
                className="w-full bg-green-600 text-white rounded-xl py-3 font-bold text-sm active:scale-95 transition-transform disabled:opacity-50"
              >
                {savingTee ? "Saving…" : `Save ${pendingTee.color.charAt(0).toUpperCase() + pendingTee.color.slice(1)} tees`}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );

  if (round.game === "6-6-6") {
    return (
      <div className="space-y-4">
        {teeSection}
        <p className="text-sm text-gray-700">
          Assign partners for each 6-hole segment. Each player can appear in one team per segment.
        </p>

        {segments.map((seg, segIdx) => (
          <div key={segIdx} className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="bg-gray-100 px-4 py-2">
              <span className="text-xs font-bold text-gray-700 uppercase">
                Segment {segIdx + 1} · Holes {seg.startHole}–{seg.endHole}
              </span>
            </div>

            {([["team1", "Team 1"], ["team2", "Team 2"]] as const).map(([teamKey, teamLabel]) => (
              <div key={teamKey} className="px-4 py-3 border-t border-gray-100">
                <p className="text-xs font-bold text-gray-700 mb-2">{teamLabel}</p>
                <div className="flex flex-wrap gap-2">
                  {round.players.map((player) => {
                    const isSelected = seg[teamKey].includes(player.uid);
                    const otherKey = teamKey === "team1" ? "team2" : "team1";
                    const isInOtherTeam = seg[otherKey].includes(player.uid);

                    return (
                      <button
                        key={player.uid}
                        disabled={isInOtherTeam}
                        onClick={() => {
                          setSegments((prev) => prev.map((s, si) => {
                            if (si !== segIdx) return s;
                            const currentTeam = s[teamKey];
                            const updated = isSelected
                              ? currentTeam.filter((uid) => uid !== player.uid)
                              : [...currentTeam, player.uid];
                            return { ...s, [teamKey]: updated };
                          }));
                        }}
                        className={`px-3 py-1.5 rounded-full text-sm font-semibold transition-colors ${
                          isSelected ? "bg-green-600 text-white" :
                          isInOtherTeam ? "bg-gray-100 text-gray-300 cursor-not-allowed" :
                          "bg-gray-100 text-gray-800 active:bg-gray-200"
                        }`}
                      >
                        {player.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ))}

        {error && <p className="text-red-700 text-sm bg-red-50 border border-red-200 rounded-xl px-4 py-3">{error}</p>}
        <button
          onClick={handleSave}
          disabled={saving}
          className={`w-full py-4 rounded-2xl font-bold text-lg transition-all ${
            saved ? "bg-green-500 text-white" : "bg-green-600 text-white active:scale-95"
          } disabled:opacity-50`}
        >
          {saved ? "✓ Saved!" : saving ? "Saving…" : "Save Pairings"}
        </button>
      </div>
    );
  }

  // Cha-Cha-Cha
  return (
    <div className="space-y-4">
      {teeSection}
      <p className="text-sm text-gray-700">
        Assign each player to a 4-person team.
      </p>

      {teams.map((team, teamIdx) => (
        <div key={team.id} className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="bg-gray-100 px-4 py-2 flex items-center justify-between">
            <input
              className="text-sm font-bold text-gray-800 bg-transparent border-none outline-none w-40"
              value={team.name}
              onChange={(e) => setTeams((prev) => prev.map((t, i) => i === teamIdx ? { ...t, name: e.target.value } : t))}
            />
            <span className="text-xs font-semibold text-gray-600">{team.playerUids.length}/4 players</span>
          </div>
          <div className="px-4 py-3 flex flex-wrap gap-2">
            {round.players.map((player) => {
              const isInThisTeam = team.playerUids.includes(player.uid);
              const isInOtherTeam = teams.some((t, i) => i !== teamIdx && t.playerUids.includes(player.uid));
              const isFull = !isInThisTeam && team.playerUids.length >= 4;

              return (
                <button
                  key={player.uid}
                  disabled={isInOtherTeam || isFull}
                  onClick={() => {
                    setTeams((prev) => prev.map((t, i) => {
                      if (i !== teamIdx) return t;
                      return {
                        ...t,
                        playerUids: isInThisTeam
                          ? t.playerUids.filter((uid) => uid !== player.uid)
                          : [...t.playerUids, player.uid],
                      };
                    }));
                  }}
                  className={`px-3 py-1.5 rounded-full text-sm font-semibold transition-colors ${
                    isInThisTeam ? "bg-green-600 text-white" :
                    isInOtherTeam || isFull ? "bg-gray-100 text-gray-300 cursor-not-allowed" :
                    "bg-gray-100 text-gray-800 active:bg-gray-200"
                  }`}
                >
                  {player.name}
                </button>
              );
            })}
          </div>
        </div>
      ))}

      <button
        onClick={() => setTeams((prev) => [...prev, { id: `team_${prev.length}`, name: `Team ${prev.length + 1}`, playerUids: [] }])}
        className="w-full border-2 border-dashed border-gray-300 rounded-2xl py-3 text-gray-600 text-sm font-semibold hover:border-green-400 hover:text-green-700"
      >
        + Add Team
      </button>

      {error && <p className="text-red-700 text-sm bg-red-50 border border-red-200 rounded-xl px-4 py-3">{error}</p>}
      <button
        onClick={handleSave}
        disabled={saving}
        className={`w-full py-4 rounded-2xl font-bold text-lg transition-all ${
          saved ? "bg-green-500 text-white" : "bg-green-600 text-white active:scale-95"
        } disabled:opacity-50`}
      >
        {saved ? "✓ Saved!" : saving ? "Saving…" : "Save Teams"}
      </button>
    </div>
  );
}
