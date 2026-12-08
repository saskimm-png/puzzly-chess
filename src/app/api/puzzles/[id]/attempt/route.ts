import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db/sqlite";
import { ensureSeeded } from "@/lib/db/seed";
import { getCurrentUser } from "@/lib/services/auth-service";
import { updateGlicko2 } from "@/lib/chess/glicko2";
import { addDailyActivityPoints, grantAchievement } from "@/lib/services/achievements";
import { jsonError } from "@/lib/http/api-helpers";

const AttemptSchema = z.object({
  solved: z.boolean(),
  attemptsCount: z.number().int().min(1).max(50).default(1),
  solveMs: z.number().int().min(0).max(3_600_000).default(5000),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  ensureSeeded();
  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = AttemptSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid attempt payload.", 400, "VALIDATION_ERROR");
  }

  const db = getDb();
  const puzzle = db
    .prepare("SELECT id, rating FROM puzzles WHERE id = ?")
    .get(id) as { id: string; rating: number } | undefined;

  if (!puzzle) {
    return jsonError("Puzzle not found.", 404, "PUZZLE_NOT_FOUND");
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({
      ok: true,
      saved: false,
      solved: parsed.data.solved,
    });
  }

  const rRow = db
    .prepare(
      "SELECT rating, rd, volatility, peak_rating, current_streak, longest_streak FROM ratings WHERE user_id = ? AND category = 'puzzle'"
    )
    .get(user.id) as
    | {
        rating: number;
        rd: number;
        volatility: number;
        peak_rating: number;
        current_streak: number;
        longest_streak: number;
      }
    | undefined;

  const oldRating = rRow?.rating ?? 1200;
  const score: 0 | 1 = parsed.data.solved && parsed.data.attemptsCount === 1 ? 1 : 0;

  const nextG = updateGlicko2(
    {
      rating: oldRating,
      rd: rRow?.rd ?? 350,
      volatility: rRow?.volatility ?? 0.06,
    },
    [{ opponent: { rating: puzzle.rating, rd: 150, volatility: 0.06 }, score }]
  );

  // If solved after mistakes, don't penalize harshly—keep at least oldRating - 5
  const finalRating = parsed.data.solved
    ? Math.max(oldRating, nextG.rating)
    : Math.max(400, nextG.rating);

  const streak =
    parsed.data.solved && parsed.data.attemptsCount === 1
      ? (rRow?.current_streak ?? 0) + 1
      : 0;
  const longest = Math.max(rRow?.longest_streak ?? 0, streak);
  const peak = Math.max(rRow?.peak_rating ?? 1200, finalRating);

  db.prepare(
    `INSERT INTO puzzle_attempts (id, user_id, puzzle_id, solved, attempts_count, solve_ms, rating_before, rating_after)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    `pa_${crypto.randomUUID()}`,
    user.id,
    puzzle.id,
    parsed.data.solved ? 1 : 0,
    parsed.data.attemptsCount,
    parsed.data.solveMs,
    oldRating,
    finalRating
  );

  db.prepare(
    `UPDATE ratings SET
      rating = ?, rd = ?, volatility = ?, peak_rating = ?,
      games_played = games_played + 1,
      wins = wins + ?, losses = losses + ?,
      current_streak = ?, longest_streak = ?, updated_at = datetime('now')
     WHERE user_id = ? AND category = 'puzzle'`
  ).run(
    finalRating,
    nextG.rd,
    nextG.volatility,
    peak,
    parsed.data.solved ? 1 : 0,
    parsed.data.solved ? 0 : 1,
    streak,
    longest,
    user.id
  );

  db.prepare(
    "INSERT INTO rating_history (id, user_id, category, rating, game_id) VALUES (?, ?, 'puzzle', ?, ?)"
  ).run(`rh_${crypto.randomUUID()}`, user.id, finalRating, puzzle.id);

  if (parsed.data.solved) {
    addDailyActivityPoints(user.id, 10, { puzzles: 1 });
    const solvedTotal = (
      db
        .prepare("SELECT COUNT(DISTINCT puzzle_id) AS cnt FROM puzzle_attempts WHERE user_id = ? AND solved = 1")
        .get(user.id) as { cnt: number }
    ).cnt;
    if (solvedTotal >= 15 || finalRating >= 1500) {
      grantAchievement(user.id, "puzzle_master");
    }
    if (streak >= 5) {
      grantAchievement(user.id, "perfect_tactics");
    }
  }

  return NextResponse.json({
    ok: true,
    saved: true,
    ratingBefore: oldRating,
    ratingAfter: finalRating,
    streak,
  });
}
