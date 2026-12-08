import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/services/auth-service";
import { generateTournamentPairings, syncTournamentLifecycles } from "@/lib/services/tournaments";
import { gameManager } from "@/lib/services/game-manager";
import { jsonError } from "@/lib/http/api-helpers";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  syncTournamentLifecycles();
  const user = await getCurrentUser();
  if (!user) {
    return jsonError("Authentication required.", 401, "UNAUTHORIZED");
  }

  const { id } = await context.params;
  const created = generateTournamentPairings(id);
  gameManager.spawnGamesForPendingTournamentPairings();

  return NextResponse.json({ ok: true, pairingsCreated: created.length });
}
