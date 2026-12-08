import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/sqlite";
import { getCurrentUser } from "@/lib/services/auth-service";
import { syncTournamentLifecycles } from "@/lib/services/tournaments";
import { gameManager } from "@/lib/services/game-manager";
import { jsonError } from "@/lib/http/api-helpers";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  syncTournamentLifecycles();
  gameManager.spawnGamesForPendingTournamentPairings();

  const { id } = await context.params;
  const user = await getCurrentUser();
  const db = getDb();

  const t = db
    .prepare("SELECT * FROM tournaments WHERE id = ? OR slug = ?")
    .get(id, id) as Record<string, unknown> | undefined;

  if (!t) {
    return jsonError("Tournament not found.", 404, "TOURNAMENT_NOT_FOUND");
  }

  const tid = String(t.id);
  const standings = db
    .prepare(
      `SELECT tr.user_id, tr.score, tr.tiebreak, tr.games_played, tr.wins, tr.draws, tr.losses, tr.streak,
              p.username, p.display_name, p.avatar_url,
              COALESCE(r.rating, 1200) AS rating
       FROM tournament_registrations tr
       JOIN profiles p ON p.user_id = tr.user_id
       LEFT JOIN ratings r ON r.user_id = tr.user_id AND r.category = ?
       WHERE tr.tournament_id = ? AND tr.withdrawn = 0
       ORDER BY tr.score DESC, tr.tiebreak DESC, tr.wins DESC, rating DESC`
    )
    .all(String(t.category), tid);

  const pairings = db
    .prepare(
      `SELECT tp.*, wp.username AS white_username, bp.username AS black_username
       FROM tournament_pairings tp
       JOIN profiles wp ON wp.user_id = tp.white_id
       LEFT JOIN profiles bp ON bp.user_id = tp.black_id
       WHERE tp.tournament_id = ?
       ORDER BY tp.round_number DESC, tp.created_at DESC
       LIMIT 60`
    )
    .all(tid);

  let isRegistered = false;
  let activeGameId: string | null = null;
  if (user) {
    isRegistered = Boolean(
      db
        .prepare(
          "SELECT 1 FROM tournament_registrations WHERE tournament_id = ? AND user_id = ? AND withdrawn = 0"
        )
        .get(tid, user.id)
    );
    const activePairing = db
      .prepare(
        `SELECT game_id FROM tournament_pairings
         WHERE tournament_id = ? AND status = 'active' AND (white_id = ? OR black_id = ?) AND game_id IS NOT NULL
         ORDER BY created_at DESC LIMIT 1`
      )
      .get(tid, user.id, user.id) as { game_id: string } | undefined;
    activeGameId = activePairing?.game_id ?? null;
  }

  return NextResponse.json({
    tournament: {
      id: tid,
      slug: t.slug,
      titleTr: t.title_tr,
      titleEn: t.title_en,
      descriptionTr: t.description_tr,
      descriptionEn: t.description_en,
      format: t.format,
      category: t.category,
      timeControlLabel: t.time_control_label,
      initialMs: Number(t.initial_ms),
      incrementMs: Number(t.increment_ms),
      rated: Number(t.rated) === 1,
      maxPlayers: Number(t.max_players),
      roundsTotal: Number(t.rounds_total),
      currentRound: Number(t.current_round),
      durationMinutes: Number(t.duration_minutes),
      status: t.status,
      startsAt: t.starts_at,
      endsAt: t.ends_at,
      timezone: t.timezone,
      participantCount: standings.length,
      isRegistered,
      activeGameId,
    },
    standings,
    pairings,
  });
}
