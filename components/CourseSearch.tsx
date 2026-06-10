"use client";

import { useState, useEffect, useRef } from "react";
import { TeeColor, TeeData } from "@/lib/types";

interface SearchResult {
  id: number;
  club_name: string;
  course_name: string;
  location: { city: string; state: string; country: string };
}

interface ApiTee {
  tee_name: string;
  slope_rating: number;
  course_rating: number;
  pars: number[];
  handicap_indices: number[];
  yardages: number[];
}

interface Props {
  onCourseSelected: (name: string, tees: TeeData[]) => void;
  hideTeeSelector?: boolean;
}

const TEE_NAME_TO_COLOR: Record<string, TeeColor> = {
  black: "black",
  blue: "blue",
  white: "white",
  red: "red",
  gold: "gold",
  yellow: "gold",
  green: "white",
  silver: "white",
  championship: "black",
  mens: "blue",
  ladies: "red",
  senior: "gold",
};

function guessColor(teeName: string): TeeColor {
  const lower = teeName.toLowerCase();
  for (const [key, color] of Object.entries(TEE_NAME_TO_COLOR)) {
    if (lower.includes(key)) return color;
  }
  return "white";
}

const TEE_BG: Record<TeeColor, string> = {
  black: "bg-gray-900 text-white border-gray-900",
  blue: "bg-blue-600 text-white border-blue-600",
  white: "bg-white text-gray-900 border-gray-400",
  red: "bg-red-600 text-white border-red-600",
  gold: "bg-yellow-500 text-white border-yellow-500",
};

export default function CourseSearch({ onCourseSelected, hideTeeSelector = false }: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);

  const [selectedCourse, setSelectedCourse] = useState<SearchResult | null>(null);
  const [apiTees, setApiTees] = useState<ApiTee[]>([]);
  const [loadingTees, setLoadingTees] = useState(false);
  const [selectedTeeName, setSelectedTeeName] = useState("");

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const suppressSearchRef = useRef(false); // true after user picks a course

  // Debounced search — skipped when query was set programmatically after selection
  useEffect(() => {
    if (suppressSearchRef.current) { suppressSearchRef.current = false; return; }
    if (query.trim().length < 2) { setResults([]); setShowDropdown(false); return; }
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      setSearchError("");
      try {
        const res = await fetch(`/api/courses?q=${encodeURIComponent(query)}`);
        const data = await res.json();
        if (data.error) {
          setSearchError(data.error.includes("not configured")
            ? "Course search requires GOLF_COURSE_API_KEY in .env.local"
            : data.error);
          setResults([]);
        } else {
          setResults(data.courses ?? []);
          setShowDropdown(true);
        }
      } catch {
        setSearchError("Search failed. Check your connection.");
      } finally {
        setSearching(false);
      }
    }, 400);
  }, [query]);

  // Close dropdown on outside click
  useEffect(() => {
    function onOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  const buildCourseName = (course: SearchResult) =>
    `${course.club_name} — ${course.course_name}`;

  const mapTee = (t: ApiTee): TeeData => ({
    color: guessColor(t.tee_name),
    slope: t.slope_rating,
    rating: t.course_rating,
    pars: t.pars.length === 18 ? t.pars : Array(18).fill(4),
    handicapIndices: t.handicap_indices.length === 18
      ? t.handicap_indices
      : Array.from({ length: 18 }, (_, i) => i + 1),
  });

  const selectCourse = async (course: SearchResult) => {
    setSelectedCourse(course);
    const name = buildCourseName(course);
    suppressSearchRef.current = true; // prevent the query change from triggering a new search
    setQuery(name);
    setShowDropdown(false);

    // Immediately notify parent so course name is set even before tee data loads
    onCourseSelected(name, []);

    setLoadingTees(true);
    setApiTees([]);
    setSelectedTeeName("");

    try {
      const res = await fetch(`/api/courses/${course.id}`);
      const data = await res.json();
      if (!data.error && data.tees?.length > 0) {
        setApiTees(data.tees);
        setSelectedTeeName(data.tees[0].tee_name);
        // Notify with the first tee pre-selected
        onCourseSelected(name, data.tees.map(mapTee));
      }
    } catch {
      // tee data unavailable — course name is already set above
    } finally {
      setLoadingTees(false);
    }
  };

  const handleTeeSelect = (teeName: string) => {
    if (!selectedCourse) return;
    setSelectedTeeName(teeName);
    const tee = apiTees.find((t) => t.tee_name === teeName);
    if (tee) onCourseSelected(buildCourseName(selectedCourse), apiTees.map(mapTee));
  };

  const hasTeeData = (tee: ApiTee) =>
    tee.slope_rating && tee.handicap_indices.some((h) => h > 0);

  return (
    <div ref={containerRef} className="space-y-3">
      {/* Search input */}
      <div className="relative">
        <input
          className="w-full border-2 border-gray-300 rounded-xl px-4 py-3 text-gray-900 placeholder-gray-500 focus:outline-none focus:border-green-500 bg-white text-base"
          placeholder="Search course name…"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setSelectedCourse(null); }}
          onFocus={() => results.length > 0 && setShowDropdown(true)}
        />
        {searching && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm">Searching…</div>
        )}

        {/* Dropdown */}
        {showDropdown && results.length > 0 && (
          <div className="absolute z-[100] w-full mt-1 bg-white border-2 border-gray-200 rounded-xl shadow-xl overflow-hidden">
            {results.map((c) => (
              <button
                key={c.id}
                onMouseDown={() => selectCourse(c)}
                className="w-full text-left px-4 py-3 border-b border-gray-100 last:border-0 active:bg-green-50 hover:bg-gray-50"
              >
                <p className="font-semibold text-gray-900">{c.club_name}</p>
                <p className="text-sm text-gray-700">
                  {c.course_name} · {c.location?.city}, {c.location?.state}
                </p>
              </button>
            ))}
          </div>
        )}
      </div>

      {searchError && (
        <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3">{searchError}</p>
      )}

      {loadingTees && (
        <p className="text-sm text-gray-700 bg-gray-50 rounded-xl px-4 py-3">Loading tee data…</p>
      )}

      {/* Tee selector */}
      {!hideTeeSelector && apiTees.length > 0 && (
        <div>
          <p className="text-sm font-bold text-gray-900 mb-2">Select Tees</p>
          <div className="flex flex-wrap gap-2">
            {apiTees.map((tee) => {
              const color = guessColor(tee.tee_name);
              const hasData = hasTeeData(tee);
              return (
                <button
                  key={tee.tee_name}
                  onClick={() => handleTeeSelect(tee.tee_name)}
                  className={`px-4 py-2.5 rounded-xl text-sm font-bold border-2 transition-all ${TEE_BG[color]} ${
                    selectedTeeName === tee.tee_name
                      ? "ring-2 ring-offset-2 ring-green-500 scale-105"
                      : "opacity-80"
                  }`}
                >
                  <div>{tee.tee_name}</div>
                  <div className={`text-xs mt-0.5 ${color === "white" ? "text-gray-600" : "opacity-80"}`}>
                    {hasData ? `${tee.slope_rating} / ${tee.course_rating}` : "No rating data"}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected tee summary */}
          {selectedTeeName && (() => {
            const tee = apiTees.find((t) => t.tee_name === selectedTeeName);
            if (!tee) return null;
            const hasHcp = tee.handicap_indices.some((h) => h > 0);
            return (
              <div className="mt-3 bg-green-50 border border-green-200 rounded-xl px-4 py-3">
                <p className="text-sm font-bold text-green-900">
                  ✓ {tee.tee_name} tees loaded
                </p>
                <p className="text-sm text-green-800 mt-0.5">
                  Slope {tee.slope_rating} · Rating {tee.course_rating}
                  {hasHcp ? " · Per-hole handicap indices ✓" : " · Handicap indices not available for this course"}
                </p>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}
