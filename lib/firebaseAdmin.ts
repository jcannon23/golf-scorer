import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

function getServiceAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!raw) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_KEY is not set — see .env.local.example");
  }
  return JSON.parse(raw);
}

const app = getApps().length === 0 ? initializeApp({ credential: cert(getServiceAccount()) }) : getApps()[0];

export const adminDb = getFirestore(app);
