"use client";

import { useState } from "react";
import { Round } from "@/lib/types";
import { saveScore } from "@/lib/firestore";
import { netScoreForHole, strokesOnHole, courseHandicap } from "@/lib/gameLogic";

interface Props {
  round: Round;
  scores: Record<string, Record<number, number>>;
  userId: string;
}

export default function ScoreEntry({ round, scores, userId }: Props) {
  const [selectedPlayerUid, setSelectedPlayerUid] = useState(
    round.players.find((p) => p.uid === userId)?.uid ?? round.players[0]?.uid ?? ""
  );
  const [selectedHole, setSelectedHole] = useState(1);
  const [inputValue, setInputValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const selectedPlayer = round.players.find((p) => p.uid === selectedPlayerUid);
  const currentGross = scores[selectedPlayerUid]?.[selectedHole];
  const par = round.tee?.pars[selectedHole - 1] ?? 4;
  const hcpIndex = round.tee?.handicapIndices[selectedHole - 1];

  // Strokes this player gets on the current hole
  const strokesThisHole = selectedPlayer && round.tee && hcpIndex
    ? strokesOnHole(selectedPlayer.handicap, hcpIndex, round.tee)
    : 0;

  const previewNet = inputValue && selectedPlayer
    ? netScoreForHole(parseInt(inputValue), selectedPlayer.handicap, selectedHole - 1, round.tee)
    : null;

  // How many strokes a player gets on a given hole (for the hole grid)
  const getStrokes = (hole: number): number => {
    if (!selectedPlayer || !round.tee) return 0;
    const hcp = round.tee.handicapIndices[hole - 1];
    if (!hcp) return 0;
    return strokesOnHole(selectedPlayer.handicap, hcp, round.tee);
  };

  const handleSave = async () => {
    const gross = parseInt(inputValue);
    if (isNaN(gross) || gross < 1 || gross > 15) return;
    setSaving(true);
    try {
      await saveScore(round.id, selectedPlayerUid, selectedHole, gross);
      setSaved(true);
      setInputValue("");
      setTimeout(() => setSaved(false), 1500);
      if (selectedHole < 18) setSelectedHole((h) => h + 1);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Player selector */}
      <div>
        <label className="block text-sm font-semibold text-gray-800 mb-2">Player</label>
        <div className="grid grid-cols-2 gap-2">
          {round.players.map((p) => {
            const ch = round.tee ? courseHandicap(p.handicap, round.tee) : Math.round(p.handicap);
            return (
              <button
                key={p.uid}
                onClick={() => setSelectedPlayerUid(p.uid)}
                className={`py-2.5 px-3 rounded-xl text-sm font-semibold text-left transition-colors ${
                  selectedPlayerUid === p.uid
                    ? "bg-green-600 text-white"
                    : "bg-white border border-gray-300 text-gray-800"
                }`}
              >
                <div className="truncate">{p.name}</div>
                <div className={`text-xs mt-0.5 ${selectedPlayerUid === p.uid ? "text-green-100" : "text-gray-500"}`}>
                  Idx {p.handicap} · {ch} course strokes
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Hole selector with pop indicators */}
      <div>
        <label className="block text-sm font-semibold text-gray-800 mb-1">Hole</label>
        {round.tee && (
          <div className="flex items-center gap-3 mb-2 text-xs text-gray-700">
            <span className="flex items-center gap-1">
              <span className="inline-block w-2 h-2 rounded-full bg-red-500" /> = stroke hole
            </span>
            {selectedPlayer && round.tee && (
              <span className="font-semibold text-gray-900">
                {courseHandicap(selectedPlayer.handicap, round.tee)} strokes total
              </span>
            )}
          </div>
        )}
        <div className="grid grid-cols-9 gap-1">
          {Array.from({ length: 18 }, (_, i) => {
            const hole = i + 1;
            const hasScore = scores[selectedPlayerUid]?.[hole] !== undefined;
            const strokes = getStrokes(hole);
            const isSelected = selectedHole === hole;

            return (
              <button
                key={hole}
                onClick={() => { setSelectedHole(hole); setInputValue(""); }}
                className={`relative py-2 rounded-lg text-sm font-bold transition-colors ${
                  isSelected
                    ? "bg-green-600 text-white"
                    : hasScore
                    ? "bg-green-100 text-green-800"
                    : "bg-white border border-gray-200 text-gray-700"
                }`}
              >
                {hole}
                {strokes > 0 && (
                  <span className={`absolute -top-1 -right-1 flex gap-px`}>
                    {Array.from({ length: strokes }).map((_, si) => (
                      <span
                        key={si}
                        className={`w-2 h-2 rounded-full border border-white ${
                          isSelected ? "bg-yellow-300" : "bg-red-500"
                        }`}
                      />
                    ))}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Score input */}
      <div className="bg-white border-2 border-gray-200 rounded-2xl p-5">
        {/* Hole header */}
        <div className="text-center mb-4">
          <div className="flex items-center justify-center gap-2 mb-1">
            <p className="text-lg font-bold text-gray-900">
              {selectedPlayer?.name} · Hole {selectedHole}
            </p>
            {strokesThisHole > 0 && (
              <span className="bg-red-500 text-white text-xs font-black px-2.5 py-1 rounded-full">
                {strokesThisHole === 1 ? "POP" : "DOUBLE POP"}
              </span>
            )}
          </div>
          <div className="flex items-center justify-center gap-2 text-sm text-gray-700 flex-wrap">
            <span className="font-semibold">Par {par}</span>
            {hcpIndex && <span>· Stroke index #{hcpIndex}</span>}
            {strokesThisHole > 0 && (
              <span className="text-red-700 font-semibold">
                · Gets {strokesThisHole} stroke{strokesThisHole > 1 ? "s" : ""}
              </span>
            )}
            {currentGross !== undefined && (
              <span>
                · Current:{" "}
                <strong className="text-gray-900">{currentGross}</strong> gross /{" "}
                <strong className="text-gray-900">
                  {netScoreForHole(currentGross, selectedPlayer?.handicap ?? 0, selectedHole - 1, round.tee)}
                </strong>{" "}
                net
              </span>
            )}
          </div>
        </div>

        {/* Number display */}
        <div className="text-center text-5xl font-mono font-bold text-gray-900 h-14 flex items-center justify-center border-b border-gray-100 mb-4">
          {inputValue || <span className="text-gray-300">—</span>}
        </div>

        {/* Number pad */}
        <div className="grid grid-cols-3 gap-2 mb-2">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
            <button
              key={n}
              onClick={() => setInputValue(String(n))}
              className={`py-4 rounded-xl text-xl font-bold transition-colors ${
                inputValue === String(n) ? "bg-green-600 text-white" : "bg-gray-100 text-gray-900 active:bg-gray-200"
              }`}
            >
              {n}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-2">
          <button
            onClick={() => setInputValue("")}
            className="py-3 rounded-xl text-base font-semibold bg-gray-100 text-gray-700 active:bg-gray-200"
          >
            CLR
          </button>
          {[10, 11, 12].map((n) => (
            <button
              key={n}
              onClick={() => setInputValue(String(n))}
              className={`py-3 rounded-xl text-base font-bold transition-colors ${
                inputValue === String(n) ? "bg-green-600 text-white" : "bg-gray-100 text-gray-900 active:bg-gray-200"
              }`}
            >
              {n}
            </button>
          ))}
        </div>

        {/* Net preview */}
        {previewNet !== null && selectedPlayer && (
          <div className={`mt-3 rounded-xl px-4 py-3 text-center ${
            strokesThisHole > 0 ? "bg-red-50 border border-red-200" : "bg-gray-50"
          }`}>
            <span className="text-sm font-semibold text-gray-800">
              Net score: <strong className="text-gray-900 text-base">{previewNet}</strong>
              {"  "}
              <span className="text-gray-600">
                ({previewNet - par >= 0 ? "+" : ""}{previewNet - par} vs par)
              </span>
            </span>
            {strokesThisHole > 0 && (
              <p className="text-xs text-red-700 font-semibold mt-0.5">
                Gross {inputValue} − {strokesThisHole} stroke{strokesThisHole > 1 ? "s" : ""} = net {previewNet}
              </p>
            )}
          </div>
        )}

        <button
          onClick={handleSave}
          disabled={!inputValue || saving}
          className={`w-full mt-4 py-4 rounded-2xl font-bold text-lg transition-all ${
            saved ? "bg-green-500 text-white scale-95" :
            !inputValue || saving ? "bg-gray-200 text-gray-400" :
            "bg-green-600 text-white active:scale-95"
          }`}
        >
          {saved ? "✓ Saved!" : saving ? "Saving…" : "Save Score"}
        </button>
      </div>
    </div>
  );
}
