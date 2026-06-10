import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  Unsubscribe,
} from "firebase/firestore";
import { db } from "./firebase";
import { Round, Player, ScoreEntry } from "./types";

// Rounds
export async function createRound(round: Omit<Round, "id">): Promise<string> {
  const ref = doc(collection(db, "rounds"));
  await setDoc(ref, { ...round, id: ref.id });
  return ref.id;
}

export async function getRound(roundId: string): Promise<Round | null> {
  const snap = await getDoc(doc(db, "rounds", roundId));
  return snap.exists() ? (snap.data() as Round) : null;
}

export async function updateRound(roundId: string, data: Partial<Round>): Promise<void> {
  await updateDoc(doc(db, "rounds", roundId), data as Record<string, unknown>);
}

export function subscribeRound(roundId: string, cb: (round: Round) => void): Unsubscribe {
  return onSnapshot(doc(db, "rounds", roundId), (snap) => {
    if (snap.exists()) cb(snap.data() as Round);
  });
}

export async function deleteRound(roundId: string): Promise<void> {
  // Firestore doesn't auto-delete subcollections — delete all scores first
  const scoresSnap = await getDocs(collection(db, "rounds", roundId, "scores"));
  await Promise.all(scoresSnap.docs.map((d) => deleteDoc(d.ref)));
  await deleteDoc(doc(db, "rounds", roundId));
}

export async function listRounds(): Promise<Round[]> {
  const snap = await getDocs(query(collection(db, "rounds"), orderBy("date", "desc")));
  return snap.docs.map((d) => d.data() as Round);
}

// Scores: stored at rounds/{roundId}/scores/{playerUid}_{hole}
function scoreDocId(playerUid: string, hole: number) {
  return `${playerUid}_${hole}`;
}

export async function saveScore(roundId: string, playerUid: string, hole: number, gross: number): Promise<void> {
  const ref = doc(db, "rounds", roundId, "scores", scoreDocId(playerUid, hole));
  await setDoc(ref, { roundId, playerUid, hole, gross });
}

export async function deleteScore(roundId: string, playerUid: string, hole: number): Promise<void> {
  const ref = doc(db, "rounds", roundId, "scores", scoreDocId(playerUid, hole));
  await setDoc(ref, { roundId, playerUid, hole, gross: null });
}

// Subscribe to all scores for a round — returns nested uid -> hole -> gross
export function subscribeScores(
  roundId: string,
  cb: (scores: Record<string, Record<number, number>>) => void
): Unsubscribe {
  return onSnapshot(collection(db, "rounds", roundId, "scores"), (snap) => {
    const scores: Record<string, Record<number, number>> = {};
    snap.docs.forEach((d) => {
      const entry = d.data() as ScoreEntry;
      if (entry.gross === null || entry.gross === undefined) return;
      if (!scores[entry.playerUid]) scores[entry.playerUid] = {};
      scores[entry.playerUid][entry.hole] = entry.gross;
    });
    cb(scores);
  });
}

export async function getScores(roundId: string): Promise<Record<string, Record<number, number>>> {
  const snap = await getDocs(collection(db, "rounds", roundId, "scores"));
  const scores: Record<string, Record<number, number>> = {};
  snap.docs.forEach((d) => {
    const entry = d.data() as ScoreEntry;
    if (entry.gross === null || entry.gross === undefined) return;
    if (!scores[entry.playerUid]) scores[entry.playerUid] = {};
    scores[entry.playerUid][entry.hole] = entry.gross;
  });
  return scores;
}
