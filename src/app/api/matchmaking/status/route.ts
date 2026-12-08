import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/services/auth-service";
import { getDb } from "@/lib/db/sqlite";
import { gameManager } from "@/lib/services/game-manager";
import { jsonError } from "@/lib/http/api-helpers";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError("Authentication required.", 401, "UNAUTHORIZED");
  }

  const sinceIso = req.nextUrl.searchParams.get("since") || "";
  gameManager.runMatchmakingPass();

  const db = getDb();
  const queueEntry = db
    .prepare("SELECT * FROM matchmaking_queue WHERE user_id = ?")
    .get(user.id) as
    | {
        id: string;
        category: string;
        time_control_label: string;
        rated: number;
        rating: number;
        joined_at: string;
      }
    | undefined;

  if (queueEntry) {
    const waitSec = Math.max(
      0,
      (Date.now() - new Date(queueEntry.joined_at + "Z").getTime()) / 1000
    );
    const currentRange = Math.min(600, 100 + Math.floor(waitSec / 5) * 50);
    return NextResponse.json({
      queued: true,
      matched: false,
      waitSeconds: Math.round(waitSec),
      currentRange,
      timeControl: queueEntry.time_control_label,
      rated: queueEntry.rated === 1,
    });
  }

  const activeGame = db
    .prepare(
      `SELECT id, started_at FROM games
       WHERE (white_id = ? OR black_id = ?) AND status = 'active' AND is_vs_ai = 0
         AND mode IN ('rated', 'casual', 'quick')
       ORDER BY started_at DESC LIMIT 1`
    )
    .get(user.id, user.id) as { id: string; started_at: string } | undefined;

  if (
    activeGame &&
    (!sinceIso || new Date(activeGame.started_at + "Z").getTime() >= new Date(sinceIso).getTime() - 5000)
  ) {
    return NextResponse.json({
      queued: false,
      matched: true,
      gameId: activeGame.id,
    });
  }

  return NextResponse.json({ queued: false, matched: false });
}
