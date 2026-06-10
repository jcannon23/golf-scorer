"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { listRounds, deleteRound } from "@/lib/firestore";
import { Round } from "@/lib/types";
import Link from "next/link";

export default function Home() {
  const { user, loading, signIn, signOutUser } = useAuth();
  const [rounds, setRounds] = useState<Round[]>([]);
  const [loadingRounds, setLoadingRounds] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (!user) return;
    setLoadingRounds(true);
    listRounds()
      .then(setRounds)
      .finally(() => setLoadingRounds(false));
  }, [user]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-white">
        <p className="text-gray-900 text-lg font-medium">Loading…</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-white px-6 gap-10">
        <div className="text-center">
          <div className="text-7xl mb-6">⛳</div>
          <h1 className="text-4xl font-black text-gray-900 mb-3">Golf Scorer</h1>
          <p className="text-lg font-medium text-gray-700">Live scoring for 6-6-6 &amp; Cha-Cha-Cha</p>
        </div>
        <button
          onClick={signIn}
          className="flex items-center gap-3 bg-white border-2 border-gray-300 rounded-2xl px-8 py-5 text-gray-900 font-bold text-lg shadow-sm active:scale-95 transition-transform"
        >
          <svg className="w-6 h-6 shrink-0" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
          </svg>
          Sign in with Google
        </button>
      </div>
    );
  }

  const active = rounds.filter((r) => r.status !== "complete");
  const past = rounds.filter((r) => r.status === "complete");

  return (
    <div className="max-w-lg mx-auto bg-white min-h-screen px-4 py-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-black text-gray-900">⛳ Golf Scorer</h1>
          <p className="text-base font-medium text-gray-800">{user.displayName}</p>
        </div>
        <button
          onClick={signOutUser}
          className="text-sm font-semibold text-gray-700 border border-gray-300 rounded-xl px-3 py-2 hover:bg-gray-50"
        >
          Sign out
        </button>
      </div>

      {/* New Round CTA */}
      <button
        onClick={() => router.push("/new")}
        className="w-full bg-green-600 text-white rounded-2xl py-5 font-black text-xl mb-6 active:scale-95 transition-transform shadow-lg"
      >
        + New Round
      </button>

      {loadingRounds ? (
        <p className="text-center text-gray-800 font-medium">Loading rounds…</p>
      ) : (
        <>
          {active.length > 0 && (
            <section className="mb-6">
              <h2 className="text-base font-black text-gray-900 uppercase tracking-wide mb-3">Active Rounds</h2>
              <div className="space-y-3">
                {active.map((r) => <RoundCard key={r.id} round={r} userId={user!.uid} onDeleted={() => setRounds((prev) => prev.filter((x) => x.id !== r.id))} />)}
              </div>
            </section>
          )}
          {past.length > 0 && (
            <section>
              <h2 className="text-base font-black text-gray-900 uppercase tracking-wide mb-3">Completed</h2>
              <div className="space-y-3">
                {past.map((r) => <RoundCard key={r.id} round={r} userId={user!.uid} onDeleted={() => setRounds((prev) => prev.filter((x) => x.id !== r.id))} />)}
              </div>
            </section>
          )}
          {rounds.length === 0 && (
            <div className="text-center mt-16 px-4">
              <p className="text-gray-900 text-xl font-bold mb-2">No rounds yet</p>
              <p className="text-gray-700 text-base">Tap New Round above to get started.</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function RoundCard({ round, userId, onDeleted }: { round: Round; userId: string; onDeleted: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const isOwner = round.createdBy === userId;

  const handleDelete = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation(); // prevent Link navigation
    if (!confirming) { setConfirming(true); return; }
    setDeleting(true);
    try {
      await deleteRound(round.id);
      onDeleted();
    } catch (err) {
      console.error("Delete failed:", err);
      setDeleting(false);
      setConfirming(false);
    }
  };

  const gameLabel = round.game === "6-6-6" ? "6-6-6" : "Cha-Cha-Cha";
  const statusStyle =
    round.status === "active"
      ? { bg: "bg-green-600", text: "text-white", label: "● LIVE" }
      : round.status === "setup"
      ? { bg: "bg-yellow-500", text: "text-white", label: "Setup" }
      : { bg: "bg-gray-200", text: "text-gray-800", label: "Complete" };

  return (
    <Link href={`/round/${round.id}`}>
      <div className="bg-white rounded-2xl p-4 shadow-sm border-2 border-gray-200 active:scale-95 transition-transform">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <p className="font-black text-gray-900 text-lg leading-tight truncate">{round.courseName}</p>
            <p className="text-base font-semibold text-gray-700 mt-0.5">
              {new Date(round.date).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
            </p>
          </div>
          <div className="flex flex-col items-end gap-1.5 shrink-0">
            <span className="text-xs font-bold bg-blue-600 text-white px-2.5 py-1 rounded-full">{gameLabel}</span>
            <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${statusStyle.bg} ${statusStyle.text}`}>
              {statusStyle.label}
            </span>
          </div>
        </div>
        <div className="flex items-center justify-between mt-2">
          <p className="text-sm font-semibold text-gray-700">
            {round.players.length} players · {round.createdByName}
            {round.tee && ` · ${round.tee.color.charAt(0).toUpperCase() + round.tee.color.slice(1)} tees`}
          </p>
          {isOwner && (
            <button
              onClick={handleDelete}
              disabled={deleting}
              className={`text-xs font-bold px-3 py-1.5 rounded-xl transition-colors shrink-0 ml-2 ${
                confirming
                  ? "bg-red-600 text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-red-50 hover:text-red-700"
              }`}
            >
              {deleting ? "Deleting…" : confirming ? "Tap to confirm" : "Delete"}
            </button>
          )}
        </div>
      </div>
    </Link>
  );
}
