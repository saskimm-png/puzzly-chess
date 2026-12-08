import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/auth/admin-guard";
import { getDb } from "@/lib/db/sqlite";
import { getStockfishHealth } from "@/lib/engine/stockfish";
import { jsonError } from "@/lib/http/api-helpers";

export async function GET() {
  const admin = await requireAdminUser();
  if (!admin) {
    return jsonError("Administrator access required.", 403, "FORBIDDEN");
  }

  const db = getDb();
  const stats = {
    totalUsers: (db.prepare("SELECT COUNT(*) AS c FROM users").get() as { c: number }).c,
    bannedUsers: (db.prepare("SELECT COUNT(*) AS c FROM users WHERE is_banned = 1").get() as { c: number }).c,
    activeGames: (db.prepare("SELECT COUNT(*) AS c FROM games WHERE status = 'active'").get() as { c: number }).c,
    completedGames: (db.prepare("SELECT COUNT(*) AS c FROM games WHERE status = 'completed'").get() as { c: number }).c,
    openReports: (db.prepare("SELECT COUNT(*) AS c FROM reports WHERE status = 'open'").get() as { c: number }).c,
    totalPuzzles: (db.prepare("SELECT COUNT(*) AS c FROM puzzles").get() as { c: number }).c,
    totalLessons: (db.prepare("SELECT COUNT(*) AS c FROM lessons").get() as { c: number }).c,
    totalArticles: (db.prepare("SELECT COUNT(*) AS c FROM articles").get() as { c: number }).c,
    liveTournaments: (db.prepare("SELECT COUNT(*) AS c FROM tournaments WHERE status = 'live'").get() as { c: number }).c,
  };

  const users = db
    .prepare(
      `SELECT u.id, u.email, u.role, u.email_verified, u.is_banned, u.ban_reason, u.created_at,
              p.username, p.display_name,
              COALESCE((SELECT rating FROM ratings r WHERE r.user_id = u.id AND r.category = 'blitz'), 1200) AS blitz_rating
       FROM users u
       JOIN profiles p ON p.user_id = u.id
       ORDER BY u.created_at DESC
       LIMIT 100`
    )
    .all();

  const reports = db
    .prepare(
      `SELECT rep.*,
              rp.username AS reporter_username,
              tp.username AS reported_username
       FROM reports rep
       LEFT JOIN profiles rp ON rp.user_id = rep.reporter_id
       JOIN profiles tp ON tp.user_id = rep.reported_user_id
       ORDER BY CASE rep.status WHEN 'open' THEN 0 ELSE 1 END, rep.created_at DESC
       LIMIT 100`
    )
    .all();

  const tournaments = db
    .prepare(
      `SELECT t.*,
              (SELECT COUNT(*) FROM tournament_registrations tr WHERE tr.tournament_id = t.id AND tr.withdrawn = 0) AS participant_count
       FROM tournaments t
       ORDER BY t.starts_at DESC
       LIMIT 40`
    )
    .all();

  const puzzles = db
    .prepare("SELECT id, slug, title_tr, title_en, rating, theme, difficulty, is_daily_date FROM puzzles ORDER BY created_at DESC LIMIT 50")
    .all();

  const lessons = db
    .prepare("SELECT id, slug, section, order_index, difficulty, title_tr, title_en FROM lessons ORDER BY section, order_index")
    .all();

  const articles = db
    .prepare("SELECT id, slug, category, title_tr, title_en, published, updated_at FROM articles ORDER BY id ASC")
    .all();

  const auditLogs = db
    .prepare(
      `SELECT al.*, p.username AS actor_username
       FROM audit_logs al
       LEFT JOIN profiles p ON p.user_id = al.actor_id
       ORDER BY al.created_at DESC
       LIMIT 50`
    )
    .all();

  const engine = await getStockfishHealth();

  return NextResponse.json({
    stats,
    health: {
      database: "sqlite-ok",
      engine,
      uptimeSec: Math.round(process.uptime()),
    },
    users,
    reports,
    tournaments,
    puzzles,
    lessons,
    articles,
    auditLogs,
  });
}
