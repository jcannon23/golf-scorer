import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";

const API_KEY = process.env.GOLF_COURSE_API_KEY;
const BASE = "https://api.golfcourseapi.com/v1";
// Course detail is effectively permanent — let the edge cache it for a year.
const CDN_CACHE = "public, s-maxage=31536000, stale-while-revalidate=86400";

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

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cacheRef = adminDb.collection("courseDetailsCache").doc(id);

  try {
    const cached = await cacheRef.get();
    // Tee/par/slope data for an existing course id is effectively permanent — no TTL.
    if (cached.exists) {
      return NextResponse.json(cached.data()!.course, { headers: { "Cache-Control": CDN_CACHE } });
    }
  } catch {
    // Cache read failures shouldn't block the lookup — fall through to the API call.
  }

  if (!API_KEY) {
    return NextResponse.json({ error: "GOLF_COURSE_API_KEY not configured" }, { status: 503 });
  }

  try {
    const res = await fetchWithRetry(`${BASE}/courses/${id}`);

    if (!res.ok) {
      return NextResponse.json({ error: `API error ${res.status}` }, { status: res.status });
    }

    const data = await res.json();
    const course = data.course;

    // tees is { male: [...], female: [...] } — flatten both into one list
    const rawTees = [
      ...(course.tees?.male ?? []).map((t: ApiTee) => ({ ...t, _gender: "M" })),
      ...(course.tees?.female ?? []).map((t: ApiTee) => ({ ...t, _gender: "F" })),
    ];

    const tees = rawTees.map((tee: ApiTee & { _gender: string }) => ({
      tee_name: `${tee.tee_name} (${tee._gender})`,
      slope_rating: tee.slope_rating,
      course_rating: tee.course_rating,
      pars: (tee.holes ?? []).map((h) => h.par ?? 4),
      handicap_indices: (tee.holes ?? []).map((h) => h.handicap ?? 0),
      yardages: (tee.holes ?? []).map((h) => h.yardage ?? 0),
    }));

    const result = {
      id: course.id,
      club_name: course.club_name,
      course_name: course.course_name,
      tees,
    };

    cacheRef.set({ course: result, cachedAt: Date.now() }).catch(() => {});

    return NextResponse.json(result, { headers: { "Cache-Control": CDN_CACHE } });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

interface ApiHole {
  par: number;
  yardage: number;
  handicap: number;
}

interface ApiTee {
  tee_name: string;
  slope_rating: number;
  course_rating: number;
  holes: ApiHole[];
}
