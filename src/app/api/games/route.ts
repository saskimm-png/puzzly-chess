import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/services/auth-service";
import { getDb } from "@/lib/db/sqlite";
import { ensureSeeded } from "@/lib/db/seed";
import { jsonError } from "@/lib/http/api-helpers";

export async function GET(req: NextRequest) {
  ensureSeeded();
  const user = await getCurrentUser();
  if (!user) {
    return jsonError("Authentication required.", 401, "UNAUTHORIZED");
  }

  const sp = req.nextUrl.searchParams;
  const category = sp.get("category") || "all";
  const resultFilter = sp.get("result") || "all"; // win, loss, draw, all
  const mode = sp.get("mode") || "all";
  const limit = Math.max(1, Math.min(100, Number(sp.get("limit") || "30")));

  const db = getDb();
  const rows = db
    .prepare(
      `SELECT g.id, g.white_id, g.black_id, g.white_name, g.black_name, g.is_vs_ai, g.ai_level,
              g.mode, g.category, g.time_control_label, g.rated, g.status, g.result, g.termination,
              g.winner_color, g.white_rating_before, g.white_rating_after,
              g.black_rating_before, g.black_rating_after, g.move_count, g.started_at, g.ended_at,
              EXISTS(SELECT 1 FROM game_analyses ga WHERE ga.game_id = g.id) AS has_analysis
       FROM games g
       WHERE (g.white_id = ? OR g.black_id = ?) AND g.status = 'completed'
       ORDER BY COALESCE(g.ended_at, g.started_at) DESC
       LIMIT 200`
    )
    .all(user.id, user.id) as Array<Record<string, unknown>>;

  const filtered = rows.filter((r) => {
    if (category !== "all" && r.category !== category) return false;
    if (mode !== "all" && r.mode !== mode) return false;
    if (resultFilter !== "all") {
      const userColor = r.white_id === user.id ? "w" : "b";
      const winner = r.winner_color;
      if (resultFilter === "win" && winner !== userColor) return false;
      if (resultFilter === "draw" && winner !== "draw") return false;
      if (resultFilter === "loss" && (winner === userColor || winner === "draw")) return false;
    }
    return true;
  });

  return NextResponse.json({ games: filtered.slice(0, limit) });
}
