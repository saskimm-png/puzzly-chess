import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/sqlite";
import { getCurrentUser } from "@/lib/services/auth-service";
import { syncTournamentLifecycles } from "@/lib/services/tournaments";
import { gameManager } from "@/lib/services/game-manager";

export async function GET() {
  syncTournamentLifecycles();
  gameManager.spawnGamesForPendingTournamentPairings();

  const user = await getCurrentUser();
  const db = getDb();

  const rows = db
    .prepare(
      `SELECT t.*,
              (SELECT COUNT(*) FROM tournament_registrations tr WHERE tr.tournament_id = t.id AND tr.withdrawn = 0) AS participant_count
       FROM tournaments t
       ORDER BY
         CASE t.status WHEN 'live' THEN 0 WHEN 'upcoming' THEN 1 WHEN 'completed' THEN 2 ELSE 3 END,
         t.starts_at ASC`
    )
    .all() as Array<Record<string, unknown>>;

  let registeredSet = new Set<string>();
  if (user) {
    const regRows = db
      .prepare("SELECT tournament_id FROM tournament_registrations WHERE user_id = ? AND withdrawn = 0")
      .all(user.id) as Array<{ tournament_id: string }>;
    registeredSet = new Set(regRows.map((r) => r.tournament_id));
  }

  const tournaments = rows.map((t) => ({
    id: t.id,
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
    participantCount: Number(t.participant_count),
    isRegistered: registeredSet.has(String(t.id)),
  }));

  return NextResponse.json({ tournaments });
}
