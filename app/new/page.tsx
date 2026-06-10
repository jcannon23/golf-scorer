"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { createRound } from "@/lib/firestore";
import { GameType, Player, Round, Segment666, Team, TeeData } from "@/lib/types";
import CourseSearch from "@/components/CourseSearch";

interface PlayerForm {
  name: string;
  email: string;
  handicap: string;
}

export default function NewRound() {
  const { user } = useAuth();
  const router = useRouter();

  const [courseName, setCourseName] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [game, setGame] = useState<GameType>("6-6-6");
  const [selectedTee, setSelectedTee] = useState<TeeData | null>(null);
  const [players, setPlayers] = useState<PlayerForm[]>([
    { name: "", email: "", handicap: "" },
    { name: "", email: "", handicap: "" },
    { name: "", email: "", handicap: "" },
    { name: "", email: "", handicap: "" },
  ]);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  if (!user) { router.replace("/"); return null; }

  const addPlayer = () => setPlayers((p) => [...p, { name: "", email: "", handicap: "" }]);
  const updatePlayer = (i: number, field: keyof PlayerForm, val: string) =>
    setPlayers((prev) => prev.map((p, idx) => (idx === i ? { ...p, [field]: val } : p)));
  const removePlayer = (i: number) =>
    setPlayers((prev) => prev.filter((_, idx) => idx !== i));

  const handleCourseSelected = (name: string, tees: TeeData[]) => {
    setCourseName(name);
    if (tees.length > 0) {
      setSelectedTee(tees[0]);
    }
  };

  const handleSubmit = async () => {
    setError("");
    if (!courseName.trim()) return setError("Search for and select a course.");
    const validPlayers = players.filter((p) => p.name.trim());
    if (validPlayers.length < 2) return setError("Add at least 2 players.");
    if (game === "cha-cha-cha" && validPlayers.length < 4)
      return setError("Cha-Cha-Cha requires at least 4 players.");

    const roundPlayers: Player[] = validPlayers.map((p, i) => ({
      uid: `player_${i}_${Date.now()}`,
      name: p.name.trim(),
      email: p.email.trim(),
      handicap: parseFloat(p.handicap) || 0,
    }));

    let segments: Segment666[] | undefined;
    let teams: Team[] | undefined;

    if (game === "6-6-6") {
      const p1 = roundPlayers.slice(0, 2).map((p) => p.uid);
      const p2 = roundPlayers.slice(2, 4).map((p) => p.uid);
      segments = [
        { startHole: 1, endHole: 6, team1: p1, team2: p2 },
        { startHole: 7, endHole: 12, team1: p1, team2: p2 },
        { startHole: 13, endHole: 18, team1: p1, team2: p2 },
      ];
    } else {
      teams = [];
      for (let i = 0; i < roundPlayers.length; i += 4) {
        const slice = roundPlayers.slice(i, i + 4);
        teams.push({ id: `team_${i / 4}`, name: `Team ${i / 4 + 1}`, playerUids: slice.map((p) => p.uid) });
      }
    }

    const roundData: Omit<Round, "id"> = {
      createdBy: user.uid,
      createdByName: user.displayName || user.email || "Unknown",
      game,
      courseName: courseName.trim(),
      date,
      status: "setup",
      players: roundPlayers,
      ...(selectedTee ? { tee: selectedTee } : {}),
      ...(segments ? { segments } : {}),
      ...(teams ? { teams } : {}),
    };

    setSaving(true);
    try {
      const id = await createRound(roundData);
      router.push(`/round/${id}`);
    } catch (err) {
      setError(`Failed to save: ${err instanceof Error ? err.message : String(err)}`);
      setSaving(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto bg-white min-h-screen px-4 py-6 pb-24">
      <button onClick={() => router.back()} className="text-gray-800 mb-5 flex items-center gap-1 font-semibold text-base">
        ← Back
      </button>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">New Round</h1>

      <div className="space-y-6">

        {/* Course search */}
        <div>
          <label className="block text-base font-bold text-gray-900 mb-2">Golf Course</label>
          <CourseSearch onCourseSelected={handleCourseSelected} />
          {courseName && !selectedTee && (
            <p className="text-sm text-gray-700 mt-2 bg-yellow-50 border border-yellow-200 rounded-xl px-4 py-3">
              No tee data found for this course. Handicap calculations will use a flat estimate.
            </p>
          )}
        </div>

        {/* Date */}
        <div>
          <label className="block text-base font-bold text-gray-900 mb-2">Date</label>
          <input
            type="date"
            className="w-full border-2 border-gray-300 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:border-green-500 text-base"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>

        {/* Game */}
        <div>
          <label className="block text-base font-bold text-gray-900 mb-2">Game Format</label>
          <div className="grid grid-cols-2 gap-3">
            {(["6-6-6", "cha-cha-cha"] as GameType[]).map((g) => (
              <button
                key={g}
                onClick={() => setGame(g)}
                className={`py-4 rounded-xl font-bold text-base border-2 transition-colors ${
                  game === g
                    ? "border-green-600 bg-green-600 text-white"
                    : "border-gray-300 bg-white text-gray-900"
                }`}
              >
                {g === "6-6-6" ? "6-6-6" : "Cha-Cha-Cha"}
              </button>
            ))}
          </div>
          <p className="text-sm text-gray-700 font-medium mt-2">
            {game === "6-6-6"
              ? "Best ball — partners rotate every 6 holes"
              : "4-person teams — 1 / 2 / 3 best balls by segment"}
          </p>
        </div>

        {/* Players */}
        <div>
          <label className="block text-base font-bold text-gray-900 mb-2">Players</label>
          <div className="space-y-3">
            {players.map((p, i) => (
              <div key={i} className="bg-gray-50 border-2 border-gray-200 rounded-xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-bold text-gray-900">Player {i + 1}</span>
                  {players.length > 2 && (
                    <button onClick={() => removePlayer(i)} className="text-red-600 text-sm font-bold hover:text-red-800">
                      Remove
                    </button>
                  )}
                </div>
                <div className="space-y-2">
                  <input
                    className="w-full border-2 border-gray-200 rounded-xl px-3 py-2.5 text-base text-gray-900 placeholder-gray-500 bg-white focus:outline-none focus:border-green-500"
                    placeholder="Full name *"
                    value={p.name}
                    onChange={(e) => updatePlayer(i, "name", e.target.value)}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      className="border-2 border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900 placeholder-gray-500 bg-white focus:outline-none focus:border-green-500"
                      placeholder="Email (optional)"
                      type="email"
                      value={p.email}
                      onChange={(e) => updatePlayer(i, "email", e.target.value)}
                    />
                    <input
                      className="border-2 border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900 placeholder-gray-500 bg-white focus:outline-none focus:border-green-500"
                      placeholder="Handicap index"
                      type="number"
                      step="0.1"
                      min="0"
                      max="54"
                      value={p.handicap}
                      onChange={(e) => updatePlayer(i, "handicap", e.target.value)}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
          <button
            onClick={addPlayer}
            className="mt-3 w-full border-2 border-dashed border-gray-400 rounded-xl py-3 text-gray-700 text-base font-bold hover:border-green-500 hover:text-green-700 transition-colors"
          >
            + Add Player
          </button>
        </div>

        {error && (
          <div className="bg-red-50 border-2 border-red-300 rounded-xl px-4 py-3">
            <p className="text-red-800 text-sm font-semibold">{error}</p>
          </div>
        )}

        <button
          onClick={handleSubmit}
          disabled={saving}
          className="w-full bg-green-600 text-white rounded-2xl py-5 font-bold text-xl active:scale-95 transition-transform shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {saving ? "Creating…" : "Create Round"}
        </button>
      </div>
    </div>
  );
}
