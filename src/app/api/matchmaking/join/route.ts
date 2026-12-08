import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/services/auth-service";
import { getDb } from "@/lib/db/sqlite";
import { ensureSeeded } from "@/lib/db/seed";
import { getPresetByLabel } from "@/lib/chess/time-controls";
import { gameManager } from "@/lib/services/game-manager";
import { jsonError } from "@/lib/http/api-helpers";

const JoinQueueSchema = z.object({
  timeControl: z.string().default("5+0"),
  rated: z.boolean().default(true),
});

export async function POST(req: Request) {
  ensureSeeded();
  const user = await getCurrentUser();
  if (!user) {
    return jsonError("Authentication is required for online matchmaking.", 401, "UNAUTHORIZED");
  }

  const body = await req.json().catch(() => ({}));
  const parsed = JoinQueueSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid matchmaking parameters.", 400, "VALIDATION_ERROR");
  }

  const preset = getPresetByLabel(parsed.data.timeControl);
  if (!preset) {
    return jsonError("Unsupported time control preset.", 400, "INVALID_TIME_CONTROL");
  }

  const db = getDb();
  const ratingRow = db
    .prepare("SELECT rating FROM ratings WHERE user_id = ? AND category = ?")
    .get(user.id, preset.category) as { rating: number } | undefined;
  const rating = ratingRow?.rating ?? 1200;

  db.prepare("DELETE FROM matchmaking_queue WHERE user_id = ?").run(user.id);
  db.prepare(
    `INSERT INTO matchmaking_queue (id, user_id, category, time_control_label, initial_ms, increment_ms, rated, rating)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    `mq_${crypto.randomUUID()}`,
    user.id,
    preset.category,
    preset.label,
    preset.initialMs,
    preset.incrementMs,
    parsed.data.rated ? 1 : 0,
    rating
  );

  // Immediately run a pass in case a compatible opponent is waiting
  gameManager.runMatchmakingPass();

  const stillQueued = db
    .prepare("SELECT id, joined_at, rating FROM matchmaking_queue WHERE user_id = ?")
    .get(user.id) as { id: string; joined_at: string; rating: number } | undefined;

  if (!stillQueued) {
    const matchedGame = db
      .prepare(
        `SELECT id FROM games
         WHERE (white_id = ? OR black_id = ?) AND status = 'active' AND is_vs_ai = 0
         ORDER BY started_at DESC LIMIT 1`
      )
      .get(user.id, user.id) as { id: string } | undefined;

    if (matchedGame) {
      return NextResponse.json({
        ok: true,
        matched: true,
        queued: false,
        gameId: matchedGame.id,
      });
    }
  }

  return NextResponse.json({
    ok: true,
    matched: false,
    queued: true,
    category: preset.category,
    timeControl: preset.label,
    rating,
  });
}
