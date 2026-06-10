# Golf Scorer — Setup Guide

## 1. Create a Firebase Project

1. Go to [console.firebase.google.com](https://console.firebase.google.com)
2. Click **Add project** → give it a name (e.g. "golf-scorer")
3. Disable Google Analytics if you don't need it → **Create project**

## 2. Enable Google Authentication

1. In your Firebase project → **Authentication** → **Get started**
2. **Sign-in method** tab → click **Google** → toggle **Enable** → **Save**
3. Add your production domain to **Authorized domains** once deployed

## 3. Create a Firestore Database

1. **Firestore Database** → **Create database**
2. Choose **Start in production mode** (you'll deploy the rules below)
3. Pick a region close to your users → **Enable**

## 4. Deploy Firestore Security Rules

In the Firestore console, click **Rules** tab and paste the contents of `firestore.rules`, then **Publish**.

## 5. Get Your Firebase Config

1. Project Settings (gear icon) → **General** tab → scroll to **Your apps**
2. Click **</>** (Web) → register app → copy the `firebaseConfig` object
3. Copy `.env.local.example` to `.env.local` and fill in the values:

```
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=...
NEXT_PUBLIC_FIREBASE_PROJECT_ID=...
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=...
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
NEXT_PUBLIC_FIREBASE_APP_ID=...
```

## 6. Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## 7. Deploy to Vercel (free)

```bash
npx vercel
```

Or connect your GitHub repo at [vercel.com](https://vercel.com) and add the env vars in **Project Settings → Environment Variables**.

---

## How the Games Work

### 6-6-6
- Best ball format all 18 holes
- Partners rotate every 6 holes (3 different pairings)
- Organizer sets the pairings in **Setup** tab before/during the round
- Each hole: lowest net score of the two partners counts
- Points: win = 1, tie = 0.5, loss = 0 per hole within each segment

### Cha-Cha-Cha
- 4-person teams
- Holes 1–6: **1** best ball (net) counts toward team score
- Holes 7–12: **2** best balls count (sum of lowest 2 net scores)
- Holes 13–18: **3** best balls count (sum of lowest 3 net scores)
- Lowest total net score wins

### Handicaps
- Enter each player's handicap index when creating the round
- Net score = Gross − round(handicap)
- Both gross and net are shown throughout
