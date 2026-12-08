import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db/sqlite";
import { ensureSeeded } from "@/lib/db/seed";
import { getCurrentUser } from "@/lib/services/auth-service";
import { getIstanbulDateString } from "@/lib/i18n/types";

export async function GET(req: NextRequest) {
  ensureSeeded();
  const user = await getCurrentUser();
  const sp = req.nextUrl.searchParams;
  const theme = sp.get("theme") || "all";
  const difficulty = sp.get("difficulty") || "all";
  const dailyOnly = sp.get("daily") === "1";

  const db = getDb();
  const todayIstanbul = getIstanbulDateString();

  const allPuzzles = db
    .prepare("SELECT * FROM puzzles ORDER BY rating ASC, created_at ASC")
    .all() as Array<{
    id: string;
    slug: string;
    title_tr: string;
    title_en: string;
    fen: string;
    moves_uci_json: string;
    rating: number;
    theme: string;
    difficulty: string;
    explanation_tr: string;
    explanation_en: string;
    is_daily_date: string | null;
  }>;

  let solvedIds = new Set<string>();
  let puzzleRating = 1200;
  let dailyStreak = 0;

  if (user) {
    const solvedRows = db
      .prepare("SELECT DISTINCT puzzle_id FROM puzzle_attempts WHERE user_id = ? AND solved = 1")
      .all(user.id) as Array<{ puzzle_id: string }>;
    solvedIds = new Set(solvedRows.map((r) => r.puzzle_id));

    const rRow = db
      .prepare("SELECT rating FROM ratings WHERE user_id = ? AND category = 'puzzle'")
      .get(user.id) as { rating: number } | undefined;
    if (rRow) puzzleRating = rRow.rating;

    const activityRows = db
      .prepare(
        "SELECT activity_date FROM daily_activity_points WHERE user_id = ? AND puzzles_solved > 0 ORDER BY activity_date DESC LIMIT 30"
      )
      .all(user.id) as Array<{ activity_date: string }>;
    if (activityRows.length > 0) {
      let cursor = new Date(todayIstanbul + "T00:00:00Z").getTime();
      const set = new Set(activityRows.map((a) => a.activity_date));
      // Allow streak if solved today or yesterday
      if (!set.has(todayIstanbul)) {
        cursor -= 86_400_000;
      }
      while (set.has(new Date(cursor).toISOString().slice(0, 10))) {
        dailyStreak++;
        cursor -= 86_400_000;
      }
    }
  }

  const dailyPuzzle =
    allPuzzles.find((p) => p.is_daily_date === todayIstanbul) ?? allPuzzles[0] ?? null;

  const filtered = allPuzzles.filter((p) => {
    if (dailyOnly && p.id !== dailyPuzzle?.id) return false;
    if (theme !== "all" && p.theme !== theme) return false;
    if (difficulty !== "all" && p.difficulty !== difficulty) return false;
    return true;
  });

  const formatPuzzle = (p: (typeof allPuzzles)[number]) => ({
    id: p.id,
    slug: p.slug,
    titleTr: p.title_tr,
    titleEn: p.title_en,
    fen: p.fen,
    movesUci: JSON.parse(p.moves_uci_json) as string[],
    rating: p.rating,
    theme: p.theme,
    difficulty: p.difficulty,
    explanationTr: p.explanation_tr,
    explanationEn: p.explanation_en,
    isDaily: p.id === dailyPuzzle?.id,
    solved: solvedIds.has(p.id),
  });

  return NextResponse.json({
    puzzles: filtered.map(formatPuzzle),
    dailyPuzzle: dailyPuzzle ? formatPuzzle(dailyPuzzle) : null,
    userStats: user
      ? { puzzleRating, dailyStreak, solvedCount: solvedIds.size }
      : null,
  });
}
