import { NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/db/seed";
import { gameManager } from "@/lib/services/game-manager";
import { getDb } from "@/lib/db/sqlite";
import { jsonError } from "@/lib/http/api-helpers";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  ensureSeeded();
  const { id } = await context.params;
  const game = gameManager.getPublicGameState(id);
  if (!game) {
    return jsonError("Game not found.", 404, "GAME_NOT_FOUND");
  }

  const hasAnalysis = Boolean(
    getDb().prepare("SELECT 1 FROM game_analyses WHERE game_id = ?").get(id)
  );

  return NextResponse.json({ game, hasAnalysis });
}
