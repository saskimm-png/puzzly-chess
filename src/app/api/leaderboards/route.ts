import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db/sqlite";
import { ensureSeeded } from "@/lib/db/seed";
import { getIstanbulDateString } from "@/lib/i18n/types";

export async function GET(req: NextRequest) {
  ensureSeeded();
  const sp = req.nextUrl.searchParams;
  const tab = sp.get("tab") || "daily"; // daily, weekly, monthly, bullet, blitz, rapid, puzzle, tournament
  const db = getDb();

  const todayStr = getIstanbulDateString();

  if (tab === "daily" || tab === "weekly" || tab === "monthly") {
    const daysBack = tab === "daily" ? 0 : tab === "weekly" ? 6 : 29;
    const startDateStr = getIstanbulDateString(new Date(Date.now() - daysBack * 86_400_000));

    const rows = db
      .prepare(
        `SELECT dap.user_id, p.username, p.display_name, p.avatar_url, p.country,
                SUM(dap.points) AS points,
                SUM(dap.games_played) AS games_played,
                SUM(dap.puzzles_solved) AS puzzles_solved
         FROM daily_activity_points dap
         JOIN profiles p ON p.user_id = dap.user_id
         JOIN users u ON u.id = dap.user_id
         WHERE dap.activity_date >= ? AND dap.activity_date <= ? AND u.is_banned = 0 AND p.is_public = 1
         GROUP BY dap.user_id
         ORDER BY points DESC, games_played DESC
         LIMIT 50`
      )
      .all(startDateStr, todayStr);

    return NextResponse.json({
      tab,
      boundary: { from: startDateStr, to: todayStr, timezone: "Europe/Istanbul" },
      entries: rows,
    });
  }

  if (tab === "tournament") {
    const rows = db
      .prepare(
        `SELECT tr.user_id, p.username, p.display_name, p.avatar_url, p.country,
                SUM(tr.score) AS points,
                SUM(tr.games_played) AS games_played,
                SUM(tr.wins) AS wins
         FROM tournament_registrations tr
         JOIN profiles p ON p.user_id = tr.user_id
         JOIN users u ON u.id = tr.user_id
         WHERE u.is_banned = 0 AND p.is_public = 1
         GROUP BY tr.user_id
         HAVING games_played > 0
         ORDER BY points DESC, wins DESC
         LIMIT 50`
      )
      .all();

    return NextResponse.json({ tab, entries: rows });
  }

  const category =
    tab === "bullet" || tab === "blitz" || tab === "rapid" || tab === "puzzle"
      ? tab
      : "blitz";

  const rows = db
    .prepare(
      `SELECT r.user_id, r.rating, r.peak_rating, r.games_played, r.wins, r.losses, r.draws,
              p.username, p.display_name, p.avatar_url, p.country
       FROM ratings r
       JOIN profiles p ON p.user_id = r.user_id
       JOIN users u ON u.id = r.user_id
       WHERE r.category = ? AND u.is_banned = 0 AND p.is_public = 1
       ORDER BY r.rating DESC, r.games_played DESC
       LIMIT 50`
    )
    .all(category);

  return NextResponse.json({ tab: category, entries: rows });
}
