import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";

const API_KEY = process.env.GOLF_COURSE_API_KEY;
const BASE = "https://api.golfcourseapi.com/v1";
const CACHE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30 days — course listings rarely change

// Let Vercel's edge cache serve repeat queries without re-invoking the function,
// and keep serving stale copies for a week while it revalidates in the background.
const CDN_CACHE = "public, s-maxage=86400, stale-while-revalidate=604800";

function normalizeQuery(q: string): string {
  return q.trim().toLowerCase().replace(/\s+/g, " ");
}

/** Fetch the upstream API, retrying once on a 429 (rate limits are often per-second). */
async function fetchWithRetry(url: string): Promise<Response> {
  const opts = { headers: { Authorization: `Key ${API_KEY}` } };
  let res = await fetch(url, opts);
  if (res.status === 429) {
    await new Promise((r) => setTimeout(r, 700));
    res = await fetch(url, opts);
  }
  return res;
}

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q");
  if (!q || q.trim().length < 2) {
    return NextResponse.json({ courses: [] });
  }

  const cacheKey = normalizeQuery(q);
  const cacheRef = adminDb.collection("courseSearchCache").doc(cacheKey);

  // Keep any cached copy around — even if stale — so we can fall back to it when
  // the upstream API is rate-limited or down.
  let staleCourses: CourseResult[] | null = null;
  try {
    const cached = await cacheRef.get();
    if (cached.exists) {
      const data = cached.data()!;
      staleCourses = data.courses ?? [];
      if (Date.now() - (data.cachedAt ?? 0) < CACHE_MAX_AGE_MS) {
        return NextResponse.json({ courses: data.courses ?? [] },
          { headers: { "Cache-Control": CDN_CACHE } });
      }
    }
  } catch {
    // Cache read failures shouldn't block the search — fall through to the API call.
  }

  if (!API_KEY) {
    if (staleCourses) return NextResponse.json({ courses: staleCourses });
    return NextResponse.json({ error: "GOLF_COURSE_API_KEY not configured" }, { status: 503 });
  }

  try {
    const res = await fetchWithRetry(`${BASE}/search?search_query=${encodeURIComponent(q)}`);

    if (!res.ok) {
      // Upstream failed (e.g. 429). Serve the stale cache if we have one rather
      // than breaking search entirely.
      if (staleCourses) {
        return NextResponse.json({ courses: staleCourses, stale: true });
      }
      const text = await res.text();
      return NextResponse.json({ error: `API error ${res.status}: ${text}` }, { status: res.status });
    }

    const data = await res.json();
    // Return a trimmed list so we don't send too much to the client
    const courses = (data.courses ?? []).slice(0, 10).map((c: CourseResult) => ({
      id: c.id,
      club_name: c.club_name,
      course_name: c.course_name,
      location: c.location,
    }));

    cacheRef.set({ courses, cachedAt: Date.now() }).catch(() => {});

    return NextResponse.json({ courses }, { headers: { "Cache-Control": CDN_CACHE } });
  } catch (err) {
    if (staleCourses) return NextResponse.json({ courses: staleCourses, stale: true });
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

interface CourseResult {
  id: number;
  club_name: string;
  course_name: string;
  location: { city: string; state: string; country: string };
}
