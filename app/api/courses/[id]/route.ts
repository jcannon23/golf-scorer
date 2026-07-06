import { NextRequest, NextResponse } from "next/server";

const API_KEY = process.env.GOLF_COURSE_API_KEY;
const BASE = "https://api.golfcourseapi.com/v1";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  if (!API_KEY) {
    return NextResponse.json({ error: "GOLF_COURSE_API_KEY not configured" }, { status: 503 });
  }

  try {
    const res = await fetch(`${BASE}/courses/${id}`, {
      headers: { Authorization: `Key ${API_KEY}` },
      next: { revalidate: 86400 },
    });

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

    return NextResponse.json({
      id: course.id,
      club_name: course.club_name,
      course_name: course.course_name,
      tees,
    });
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
