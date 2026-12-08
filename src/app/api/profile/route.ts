import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/services/auth-service";
import { getDb } from "@/lib/db/sqlite";
import { verifyPassword } from "@/lib/auth/security";
import { clearSessionCookie, jsonError, LOCALE_COOKIE_NAME } from "@/lib/http/api-helpers";

const UpdateProfileSchema = z.object({
  displayName: z.string().min(2).max(40).optional(),
  bio: z.string().max(240).optional(),
  country: z.string().min(2).max(4).optional(),
  avatarUrl: z.string().min(2).max(60).optional(),
  isPublic: z.boolean().optional(),
  boardTheme: z.enum(["midnight", "slate", "emerald", "walnut"]).optional(),
  pieceSet: z.enum(["classic", "neo", "royal"]).optional(),
  soundEnabled: z.boolean().optional(),
  premoveEnabled: z.boolean().optional(),
  preferredLanguage: z.enum(["tr", "en"]).optional(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError("Authentication required.", 401, "UNAUTHORIZED");
  }

  const db = getDb();
  const profile = db
    .prepare("SELECT * FROM profiles WHERE user_id = ?")
    .get(user.id) as Record<string, unknown>;
  const ratings = db
    .prepare("SELECT * FROM ratings WHERE user_id = ?")
    .all(user.id);
  const ratingHistory = db
    .prepare(
      "SELECT category, rating, recorded_at FROM rating_history WHERE user_id = ? ORDER BY recorded_at ASC LIMIT 200"
    )
    .all(user.id);
  const achievements = db
    .prepare(
      `SELECT a.*, ua.earned_at FROM achievements a
       LEFT JOIN user_achievements ua ON ua.achievement_id = a.id AND ua.user_id = ?
       ORDER BY ua.earned_at DESC NULLS LAST, a.threshold ASC`
    )
    .all(user.id);
  const lessonCompletedCount = (
    db
      .prepare("SELECT COUNT(*) AS cnt FROM lesson_progress WHERE user_id = ? AND completed = 1")
      .get(user.id) as { cnt: number }
  ).cnt;
  const totalLessons = (
    db.prepare("SELECT COUNT(*) AS cnt FROM lessons").get() as { cnt: number }
  ).cnt;

  return NextResponse.json({
    user,
    profile,
    ratings,
    ratingHistory,
    achievements,
    learningProgress: { completed: lessonCompletedCount, total: totalLessons },
  });
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError("Authentication required.", 401, "UNAUTHORIZED");
  }

  const body = await req.json().catch(() => null);
  const parsed = UpdateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Invalid settings.", 400, "VALIDATION_ERROR");
  }

  const db = getDb();
  const d = parsed.data;

  db.prepare(
    `UPDATE profiles SET
      display_name = COALESCE(?, display_name),
      bio = COALESCE(?, bio),
      country = COALESCE(?, country),
      avatar_url = COALESCE(?, avatar_url),
      is_public = COALESCE(?, is_public),
      board_theme = COALESCE(?, board_theme),
      piece_set = COALESCE(?, piece_set),
      sound_enabled = COALESCE(?, sound_enabled),
      premove_enabled = COALESCE(?, premove_enabled)
     WHERE user_id = ?`
  ).run(
    d.displayName ?? null,
    d.bio ?? null,
    d.country ?? null,
    d.avatarUrl ?? null,
    typeof d.isPublic === "boolean" ? (d.isPublic ? 1 : 0) : null,
    d.boardTheme ?? null,
    d.pieceSet ?? null,
    typeof d.soundEnabled === "boolean" ? (d.soundEnabled ? 1 : 0) : null,
    typeof d.premoveEnabled === "boolean" ? (d.premoveEnabled ? 1 : 0) : null,
    user.id
  );

  if (d.preferredLanguage) {
    db.prepare("UPDATE users SET preferred_language = ?, updated_at = datetime('now') WHERE id = ?").run(
      d.preferredLanguage,
      user.id
    );
  }

  const res = NextResponse.json({ ok: true });
  if (d.preferredLanguage) {
    res.cookies.set(LOCALE_COOKIE_NAME, d.preferredLanguage, {
      httpOnly: false,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }
  return res;
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError("Authentication required.", 401, "UNAUTHORIZED");
  }

  const body = await req.json().catch(() => ({}));
  const db = getDb();
  const row = db
    .prepare("SELECT password_hash, role FROM users WHERE id = ?")
    .get(user.id) as { password_hash: string | null; role: string } | undefined;

  if (!row) {
    return jsonError("Account not found.", 404);
  }
  if (row.role === "admin") {
    return jsonError("Root admin account cannot be self-deleted.", 403, "FORBIDDEN");
  }

  if (row.password_hash) {
    const pass = typeof body?.password === "string" ? body.password : "";
    if (!pass || !verifyPassword(pass, row.password_hash)) {
      return jsonError("Password confirmation is incorrect.", 403, "INVALID_PASSWORD");
    }
  }

  // Delete user and cascading private records; preserve completed games anonymized via ON DELETE SET NULL
  db.prepare("DELETE FROM users WHERE id = ?").run(user.id);

  const res = NextResponse.json({ ok: true, deleted: true });
  return clearSessionCookie(res);
}
