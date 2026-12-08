import crypto from "node:crypto";
import { getDb } from "@/lib/db/sqlite";
import { getIstanbulDateString } from "@/lib/i18n/types";

export function grantAchievement(userId: string, code: string): boolean {
  const db = getDb();
  const ach = db
    .prepare("SELECT id, name_tr, name_en FROM achievements WHERE code = ?")
    .get(code) as { id: string; name_tr: string; name_en: string } | undefined;
  if (!ach) return false;

  const existing = db
    .prepare("SELECT 1 FROM user_achievements WHERE user_id = ? AND achievement_id = ?")
    .get(userId, ach.id);
  if (existing) return false;

  db.prepare(
    "INSERT INTO user_achievements (user_id, achievement_id) VALUES (?, ?)"
  ).run(userId, ach.id);

  db.prepare(
    `INSERT INTO notifications (id, user_id, type, title_tr, title_en, body_tr, body_en, link)
     VALUES (?, ?, 'achievement', ?, ?, ?, ?, '/profile')`
  ).run(
    `ntf_${crypto.randomUUID()}`,
    userId,
    `Başarım Kazanıldı: ${ach.name_tr}`,
    `Achievement Unlocked: ${ach.name_en}`,
    `"${ach.name_tr}" rozetini kazandınız!`,
    `You unlocked the "${ach.name_en}" badge!`
  );
  return true;
}

export function evaluateGameAchievements(userId: string, termination?: string | null, won?: boolean) {
  const db = getDb();
  const stats = db
    .prepare(
      `SELECT COALESCE(SUM(games_played),0) AS totalGames, COALESCE(SUM(wins),0) AS totalWins
       FROM ratings WHERE user_id = ? AND category IN ('bullet','blitz','rapid')`
    )
    .get(userId) as { totalGames: number; totalWins: number };

  if (won) {
    grantAchievement(userId, "first_victory");
    if (termination === "checkmate") {
      grantAchievement(userId, "first_checkmate");
    }
    if (stats.totalWins >= 10) grantAchievement(userId, "ten_wins");
  }
  if (stats.totalGames >= 100) grantAchievement(userId, "hundred_games");
}

export function addDailyActivityPoints(
  userId: string,
  pointsDelta: number,
  options: { games?: number; puzzles?: number } = {}
): void {
  const db = getDb();
  const today = getIstanbulDateString();
  db.prepare(
    `INSERT INTO daily_activity_points (user_id, activity_date, points, games_played, puzzles_solved, updated_at)
     VALUES (?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(user_id, activity_date) DO UPDATE SET
       points = points + excluded.points,
       games_played = games_played + excluded.games_played,
       puzzles_solved = puzzles_solved + excluded.puzzles_solved,
       updated_at = datetime('now')`
  ).run(userId, today, pointsDelta, options.games ?? 0, options.puzzles ?? 0);

  // Check 7-day activity streak
  const recentDays = db
    .prepare(
      `SELECT activity_date FROM daily_activity_points
       WHERE user_id = ? ORDER BY activity_date DESC LIMIT 7`
    )
    .all(userId) as Array<{ activity_date: string }>;

  if (recentDays.length >= 7) {
    let consecutive = true;
    for (let i = 0; i < 6; i++) {
      const d1 = new Date(recentDays[i].activity_date + "T00:00:00Z").getTime();
      const d2 = new Date(recentDays[i + 1].activity_date + "T00:00:00Z").getTime();
      if (d1 - d2 !== 86_400_000) {
        consecutive = false;
        break;
      }
    }
    if (consecutive) grantAchievement(userId, "seven_day_streak");
  }
}
