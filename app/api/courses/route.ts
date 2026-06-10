import { NextRequest, NextResponse } from "next/server";

const API_KEY = process.env.GOLF_COURSE_API_KEY;
const BASE = "https://api.golfcourseapi.com/v1";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q");
  if (!q || q.trim().length < 2) {
    return NextResponse.json({ courses: [] });
  }

  if (!API_KEY) {
    return NextResponse.json({ error: "GOLF_COURSE_API_KEY not configured" }, { status: 503 });
  }

  try {
    const res = await fetch(
      `${BASE}/search?search_query=${encodeURIComponent(q)}`,
      {
        headers: { Authorization: `Key ${API_KEY}` },
        next: { revalidate: 86400 }, // cache 24h
      }
    );

    if (!res.ok) {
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

    return NextResponse.json({ courses });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

interface CourseResult {
  id: number;
  club_name: string;
  course_name: string;
  location: { city: string; state: string; country: string };
}
