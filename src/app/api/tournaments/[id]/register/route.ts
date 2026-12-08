import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db/sqlite";
import { getCurrentUser } from "@/lib/services/auth-service";
import { generateTournamentPairings, syncTournamentLifecycles } from "@/lib/services/tournaments";
import { gameManager } from "@/lib/services/game-manager";
import { jsonError } from "@/lib/http/api-helpers";

const RegisterSchema = z.object({
  action: z.enum(["register", "withdraw"]).default("register"),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  syncTournamentLifecycles();
  const user = await getCurrentUser();
  if (!user) {
    return jsonError("Authentication is required for tournaments.", 401, "UNAUTHORIZED");
  }

  const { id } = await context.params;
  const body = await req.json().catch(() => ({}));
  const parsed = RegisterSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid tournament action.", 400, "VALIDATION_ERROR");
  }

  const db = getDb();
  const trn = db
    .prepare("SELECT id, status, max_players, format FROM tournaments WHERE id = ?")
    .get(id) as
    | { id: string; status: string; max_players: number; format: "arena" | "swiss" }
    | undefined;

  if (!trn) {
    return jsonError("Tournament not found.", 404, "TOURNAMENT_NOT_FOUND");
  }
  if (trn.status === "completed" || trn.status === "cancelled") {
    return jsonError("Registration is closed for this tournament.", 400, "REGISTRATION_CLOSED");
  }

  if (parsed.data.action === "withdraw") {
    db.prepare(
      "UPDATE tournament_registrations SET withdrawn = 1 WHERE tournament_id = ? AND user_id = ?"
    ).run(trn.id, user.id);
    return NextResponse.json({ ok: true, registered: false });
  }

  const count = (
    db
      .prepare("SELECT COUNT(*) AS cnt FROM tournament_registrations WHERE tournament_id = ? AND withdrawn = 0")
      .get(trn.id) as { cnt: number }
  ).cnt;

  if (count >= trn.max_players) {
    return jsonError("Tournament is full.", 400, "TOURNAMENT_FULL");
  }

  db.prepare(
    `INSERT INTO tournament_registrations (id, tournament_id, user_id, withdrawn)
     VALUES (?, ?, ?, 0)
     ON CONFLICT(tournament_id, user_id) DO UPDATE SET withdrawn = 0`
  ).run(`treg_${crypto.randomUUID()}`, trn.id, user.id);

  if (trn.status === "live") {
    generateTournamentPairings(trn.id);
    gameManager.spawnGamesForPendingTournamentPairings();
  }

  return NextResponse.json({ ok: true, registered: true });
}
