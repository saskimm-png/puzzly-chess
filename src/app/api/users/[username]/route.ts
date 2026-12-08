import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/sqlite";
import { ensureSeeded } from "@/lib/db/seed";
import { getCurrentUser } from "@/lib/services/auth-service";
import { jsonError } from "@/lib/http/api-helpers";

export async function GET(
  _req: Request,
  context: { params: Promise<{ username: string }> }
) {
  ensureSeeded();
  const { username } = await context.params;
  const viewer = await getCurrentUser();
  const db = getDb();

  const row = db
    .prepare(
      `SELECT u.id, u.created_at, p.username, p.display_name, p.avatar_url, p.bio, p.country, p.is_public
       FROM profiles p
       JOIN users u ON u.id = p.user_id
       WHERE LOWER(p.username) = LOWER(?) AND u.is_banned = 0`
    )
    .get(username) as
    | {
        id: string;
        created_at: string;
        username: string;
        display_name: string;
        avatar_url: string;
        bio: string;
        country: string;
        is_public: number;
      }
    | undefined;

  if (!row) {
    return jsonError("Player not found.", 404, "USER_NOT_FOUND");
  }

  const isOwner = viewer?.id === row.id;
  if (row.is_public !== 1 && !isOwner && viewer?.role !== "admin") {
    return NextResponse.json({
      privateProfile: true,
      profile: {
        username: row.username,
        displayName: row.display_name,
        avatarUrl: row.avatar_url,
        isPublic: false,
      },
    });
  }

  const ratings = db
    .prepare(
      "SELECT category, rating, peak_rating, games_played, wins, losses, draws, current_streak, longest_streak FROM ratings WHERE user_id = ?"
    )
    .all(row.id);

  const ratingHistory = db
    .prepare(
      "SELECT category, rating, recorded_at FROM rating_history WHERE user_id = ? ORDER BY recorded_at ASC LIMIT 200"
    )
    .all(row.id);

  const achievements = db
    .prepare(
      `SELECT a.code, a.name_tr, a.name_en, a.description_tr, a.description_en, a.icon, ua.earned_at
       FROM user_achievements ua
       JOIN achievements a ON a.id = ua.achievement_id
       WHERE ua.user_id = ?
       ORDER BY ua.earned_at DESC`
    )
    .all(row.id);

  const recentGames = db
    .prepare(
      `SELECT id, white_id, black_id, white_name, black_name, mode, category, time_control_label,
              rated, result, termination, winner_color, started_at, ended_at
       FROM games
       WHERE (white_id = ? OR black_id = ?) AND status = 'completed'
       ORDER BY COALESCE(ended_at, started_at) DESC
       LIMIT 15`
    )
    .all(row.id, row.id);

  const lessonCompletedCount = (
    db
      .prepare("SELECT COUNT(*) AS cnt FROM lesson_progress WHERE user_id = ? AND completed = 1")
      .get(row.id) as { cnt: number }
  ).cnt;

  return NextResponse.json({
    privateProfile: false,
    profile: {
      id: row.id,
      username: row.username,
      displayName: row.display_name,
      avatarUrl: row.avatar_url,
      bio: row.bio,
      country: row.country,
      isPublic: row.is_public === 1,
      joinedAt: row.created_at,
    },
    ratings,
    ratingHistory,
    achievements,
    recentGames,
    lessonCompletedCount,
  });
}
