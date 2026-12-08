import crypto from "node:crypto";
import { getDb } from "@/lib/db/sqlite";
import { ensureDailyTournaments } from "@/lib/db/seed";
import { grantAchievement } from "./achievements";

export interface TournamentSummary {
  id: string;
  slug: string;
  titleTr: string;
  titleEn: string;
  descriptionTr: string;
  descriptionEn: string;
  format: "arena" | "swiss";
  category: string;
  timeControlLabel: string;
  initialMs: number;
  incrementMs: number;
  rated: boolean;
  maxPlayers: number;
  roundsTotal: number;
  currentRound: number;
  durationMinutes: number;
  status: "upcoming" | "live" | "completed" | "cancelled";
  startsAt: string;
  endsAt: string | null;
  timezone: string;
  participantCount: number;
}

export function syncTournamentLifecycles(): void {
  ensureDailyTournaments();
  const db = getDb();
  const nowIso = new Date().toISOString();

  // Promote upcoming -> live when starts_at <= now
  const toStart = db
    .prepare(
      "SELECT id, format FROM tournaments WHERE status = 'upcoming' AND starts_at <= ?"
    )
    .all(nowIso) as Array<{ id: string; format: "arena" | "swiss" }>;

  for (const t of toStart) {
    db.prepare("UPDATE tournaments SET status = 'live', current_round = 1 WHERE id = ?").run(
      t.id
    );
    generateTournamentPairings(t.id);
  }

  // Complete live -> completed when ends_at <= now
  const toFinish = db
    .prepare(
      "SELECT id FROM tournaments WHERE status = 'live' AND ends_at IS NOT NULL AND ends_at <= ?"
    )
    .all(nowIso) as Array<{ id: string }>;

  for (const t of toFinish) {
    finalizeTournament(t.id);
  }
}

export function finalizeTournament(tournamentId: string): void {
  const db = getDb();
  db.prepare("UPDATE tournaments SET status = 'completed' WHERE id = ?").run(tournamentId);
  recomputeTournamentTiebreaks(tournamentId);
  const top = db
    .prepare(
      `SELECT user_id FROM tournament_registrations
       WHERE tournament_id = ? AND withdrawn = 0 AND games_played > 0
       ORDER BY score DESC, tiebreak DESC, wins DESC
       LIMIT 1`
    )
    .get(tournamentId) as { user_id: string } | undefined;
  if (top) {
    grantAchievement(top.user_id, "tournament_winner");
  }
}

export function recomputeTournamentTiebreaks(tournamentId: string): void {
  const db = getDb();
  const regs = db
    .prepare(
      "SELECT user_id, score FROM tournament_registrations WHERE tournament_id = ? AND withdrawn = 0"
    )
    .all(tournamentId) as Array<{ user_id: string; score: number }>;

  const scoreMap = new Map(regs.map((r) => [r.user_id, r.score]));
  const pairings = db
    .prepare(
      "SELECT white_id, black_id, result FROM tournament_pairings WHERE tournament_id = ? AND status = 'completed'"
    )
    .all(tournamentId) as Array<{ white_id: string; black_id: string | null; result: string }>;

  for (const r of regs) {
    let tb = 0;
    for (const p of pairings) {
      if (p.white_id === r.user_id && p.black_id) {
        const oppScore = scoreMap.get(p.black_id) ?? 0;
        if (p.result === "1-0") tb += oppScore;
        else if (p.result === "1/2-1/2") tb += oppScore * 0.5;
      } else if (p.black_id === r.user_id) {
        const oppScore = scoreMap.get(p.white_id) ?? 0;
        if (p.result === "0-1") tb += oppScore;
        else if (p.result === "1/2-1/2") tb += oppScore * 0.5;
      }
    }
    db.prepare(
      "UPDATE tournament_registrations SET tiebreak = ? WHERE tournament_id = ? AND user_id = ?"
    ).run(Number(tb.toFixed(2)), tournamentId, r.user_id);
  }
}

/**
 * Generates Swiss / Arena pairings for a tournament round.
 * Returns newly created pairings (each can spawn an active game via game-manager).
 */
export function generateTournamentPairings(tournamentId: string): Array<{
  pairingId: string;
  whiteId: string;
  blackId: string | null;
  roundNumber: number;
}> {
  const db = getDb();
  const trn = db
    .prepare(
      "SELECT id, format, current_round, rounds_total, status FROM tournaments WHERE id = ?"
    )
    .get(tournamentId) as
    | {
        id: string;
        format: "arena" | "swiss";
        current_round: number;
        rounds_total: number;
        status: string;
      }
    | undefined;

  if (!trn || trn.status !== "live") return [];

  const round = Math.max(1, trn.current_round);

  // Avoid duplicate generation for active Swiss round
  if (trn.format === "swiss") {
    const existingActive = db
      .prepare(
        "SELECT COUNT(*) AS cnt FROM tournament_pairings WHERE tournament_id = ? AND round_number = ? AND status != 'completed'"
      )
      .get(tournamentId, round) as { cnt: number };
    if (existingActive.cnt > 0) return [];
  }

  // Players not currently in an active pairing
  const busyRows = db
    .prepare(
      "SELECT white_id, black_id FROM tournament_pairings WHERE tournament_id = ? AND status IN ('pending', 'active')"
    )
    .all(tournamentId) as Array<{ white_id: string; black_id: string | null }>;

  const busySet = new Set<string>();
  for (const b of busyRows) {
    busySet.add(b.white_id);
    if (b.black_id) busySet.add(b.black_id);
  }

  const standings = db
    .prepare(
      `SELECT tr.user_id, tr.score, COALESCE(r.rating, 1200) AS rating
       FROM tournament_registrations tr
       LEFT JOIN ratings r ON r.user_id = tr.user_id AND r.category = 'blitz'
       WHERE tr.tournament_id = ? AND tr.withdrawn = 0
       ORDER BY tr.score DESC, rating DESC`
    )
    .all(tournamentId) as Array<{ user_id: string; score: number; rating: number }>;

  const available = standings.filter((s) => !busySet.has(s.user_id));
  if (available.length < 2) return [];

  // Past matchups map to avoid immediate rematches
  const past = db
    .prepare("SELECT white_id, black_id FROM tournament_pairings WHERE tournament_id = ?")
    .all(tournamentId) as Array<{ white_id: string; black_id: string | null }>;
  const playedPairs = new Set<string>();
  for (const p of past) {
    if (p.black_id) {
      playedPairs.add(`${p.white_id}:${p.black_id}`);
      playedPairs.add(`${p.black_id}:${p.white_id}`);
    }
  }

  const created: Array<{
    pairingId: string;
    whiteId: string;
    blackId: string | null;
    roundNumber: number;
  }> = [];

  const paired = new Set<string>();
  for (let i = 0; i < available.length; i++) {
    const p1 = available[i];
    if (paired.has(p1.user_id)) continue;

    let partnerIdx = -1;
    for (let j = i + 1; j < available.length; j++) {
      if (paired.has(available[j].user_id)) continue;
      if (!playedPairs.has(`${p1.user_id}:${available[j].user_id}`)) {
        partnerIdx = j;
        break;
      }
    }
    if (partnerIdx === -1) {
      for (let j = i + 1; j < available.length; j++) {
        if (!paired.has(available[j].user_id)) {
          partnerIdx = j;
          break;
        }
      }
    }

    if (partnerIdx !== -1) {
      const p2 = available[partnerIdx];
      paired.add(p1.user_id);
      paired.add(p2.user_id);

      const pairingId = `pair_${crypto.randomUUID()}`;
      // Alternate colors by round parity
      const swap = round % 2 === 0;
      const whiteId = swap ? p2.user_id : p1.user_id;
      const blackId = swap ? p1.user_id : p2.user_id;

      db.prepare(
        `INSERT INTO tournament_pairings (id, tournament_id, round_number, white_id, black_id, status)
         VALUES (?, ?, ?, ?, ?, 'pending')`
      ).run(pairingId, tournamentId, round, whiteId, blackId);

      created.push({ pairingId, whiteId, blackId, roundNumber: round });
    } else if (trn.format === "swiss") {
      // Bye point for odd player in Swiss
      paired.add(p1.user_id);
      const pairingId = `pair_${crypto.randomUUID()}`;
      db.prepare(
        `INSERT INTO tournament_pairings (id, tournament_id, round_number, white_id, black_id, result, status)
         VALUES (?, ?, ?, ?, NULL, '1-0', 'completed')`
      ).run(pairingId, tournamentId, round, p1.user_id);
      db.prepare(
        `UPDATE tournament_registrations SET score = score + 1, wins = wins + 1, games_played = games_played + 1
         WHERE tournament_id = ? AND user_id = ?`
      ).run(tournamentId, p1.user_id);
    }
  }

  return created;
}

export function recordTournamentGameResult(
  tournamentId: string,
  gameId: string,
  result: "1-0" | "0-1" | "1/2-1/2"
): void {
  const db = getDb();
  const pairing = db
    .prepare(
      "SELECT id, white_id, black_id, round_number FROM tournament_pairings WHERE tournament_id = ? AND game_id = ?"
    )
    .get(tournamentId, gameId) as
    | { id: string; white_id: string; black_id: string | null; round_number: number }
    | undefined;
  if (!pairing) return;

  db.prepare(
    "UPDATE tournament_pairings SET result = ?, status = 'completed' WHERE id = ?"
  ).run(result, pairing.id);

  const trn = db
    .prepare("SELECT format, current_round, rounds_total FROM tournaments WHERE id = ?")
    .get(tournamentId) as
    | { format: "arena" | "swiss"; current_round: number; rounds_total: number }
    | undefined;

  const updatePlayer = (userId: string, outcome: "win" | "loss" | "draw") => {
    const reg = db
      .prepare(
        "SELECT streak FROM tournament_registrations WHERE tournament_id = ? AND user_id = ?"
      )
      .get(tournamentId, userId) as { streak: number } | undefined;
    const prevStreak = reg?.streak ?? 0;
    const isArena = trn?.format === "arena";
    // Arena scoring: Win=2 (4 on streak >=2), Draw=1, Loss=0; Swiss: Win=1, Draw=0.5, Loss=0
    let pts = 0;
    let newStreak = 0;
    if (outcome === "win") {
      newStreak = prevStreak + 1;
      pts = isArena ? (prevStreak >= 2 ? 4 : 2) : 1;
    } else if (outcome === "draw") {
      newStreak = 0;
      pts = isArena ? 1 : 0.5;
    }

    db.prepare(
      `UPDATE tournament_registrations
       SET score = score + ?,
           games_played = games_played + 1,
           wins = wins + ?,
           draws = draws + ?,
           losses = losses + ?,
           streak = ?
       WHERE tournament_id = ? AND user_id = ?`
    ).run(
      pts,
      outcome === "win" ? 1 : 0,
      outcome === "draw" ? 1 : 0,
      outcome === "loss" ? 1 : 0,
      newStreak,
      tournamentId,
      userId
    );
  };

  if (result === "1-0") {
    updatePlayer(pairing.white_id, "win");
    if (pairing.black_id) updatePlayer(pairing.black_id, "loss");
  } else if (result === "0-1") {
    updatePlayer(pairing.white_id, "loss");
    if (pairing.black_id) updatePlayer(pairing.black_id, "win");
  } else {
    updatePlayer(pairing.white_id, "draw");
    if (pairing.black_id) updatePlayer(pairing.black_id, "draw");
  }

  recomputeTournamentTiebreaks(tournamentId);

  if (trn && trn.format === "swiss") {
    const pendingInRound = db
      .prepare(
        "SELECT COUNT(*) AS cnt FROM tournament_pairings WHERE tournament_id = ? AND round_number = ? AND status != 'completed'"
      )
      .get(tournamentId, trn.current_round) as { cnt: number };

    if (pendingInRound.cnt === 0) {
      if (trn.current_round >= trn.rounds_total) {
        finalizeTournament(tournamentId);
      } else {
        db.prepare(
          "UPDATE tournaments SET current_round = current_round + 1 WHERE id = ?"
        ).run(tournamentId);
        generateTournamentPairings(tournamentId);
      }
    }
  }
}
