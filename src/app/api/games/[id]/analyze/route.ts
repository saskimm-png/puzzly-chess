import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/sqlite";
import { ensureSeeded } from "@/lib/db/seed";
import { getCurrentUser } from "@/lib/services/auth-service";
import { analyzeGameWithStockfish } from "@/lib/engine/analysis";
import { grantAchievement } from "@/lib/services/achievements";
import { checkRateLimit } from "@/lib/auth/security";
import { getClientIp, jsonError } from "@/lib/http/api-helpers";

function loadCachedAnalysis(gameId: string) {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM game_analyses WHERE game_id = ?")
    .get(gameId) as
    | {
        id: string;
        game_id: string;
        white_accuracy: number;
        black_accuracy: number;
        summary_tr: string;
        summary_en: string;
        plies_json: string;
        engine_version: string;
        ai_provider: string;
        created_at: string;
      }
    | undefined;
  if (!row) return null;
  return {
    id: row.id,
    gameId: row.game_id,
    whiteAccuracy: row.white_accuracy,
    blackAccuracy: row.black_accuracy,
    summaryTr: row.summary_tr,
    summaryEn: row.summary_en,
    plies: JSON.parse(row.plies_json),
    engineVersion: row.engine_version,
    aiProvider: row.ai_provider,
    createdAt: row.created_at,
  };
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  ensureSeeded();
  const { id } = await context.params;
  const cached = loadCachedAnalysis(id);
  if (!cached) {
    return NextResponse.json({ analysis: null });
  }
  return NextResponse.json({ analysis: cached });
}

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  ensureSeeded();
  const { id } = await context.params;
  const ip = await getClientIp();
  const rl = checkRateLimit(`analyze:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return jsonError("Too many analysis requests. Please wait a moment.", 429, "RATE_LIMITED");
  }

  const db = getDb();
  const gameRow = db
    .prepare("SELECT id, status, white_id, black_id FROM games WHERE id = ?")
    .get(id) as
    | { id: string; status: string; white_id: string | null; black_id: string | null }
    | undefined;

  if (!gameRow) {
    return jsonError("Game not found.", 404, "GAME_NOT_FOUND");
  }

  // Fair-play guard: never run engine analysis on an active game!
  if (gameRow.status === "active") {
    return jsonError("Analysis is only available after the game finishes.", 403, "GAME_ACTIVE");
  }

  const existing = loadCachedAnalysis(id);
  if (existing) {
    const user = await getCurrentUser();
    if (user) grantAchievement(user.id, "deep_thinker");
    return NextResponse.json({ ok: true, analysis: existing, cached: true });
  }

  const moves = db
    .prepare("SELECT uci FROM game_moves WHERE game_id = ? ORDER BY ply ASC")
    .all(id) as Array<{ uci: string }>;

  if (moves.length === 0) {
    return jsonError("No moves in this game to analyze.", 400, "NO_MOVES");
  }

  const analysis = await analyzeGameWithStockfish(
    moves.map((m) => m.uci),
    { depth: 10, movetimeMs: 110 }
  );

  const analysisId = `ana_${crypto.randomUUID()}`;
  db.prepare(
    `INSERT INTO game_analyses (id, game_id, white_accuracy, black_accuracy, summary_tr, summary_en, plies_json, engine_version, ai_provider)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    analysisId,
    id,
    analysis.whiteAccuracy,
    analysis.blackAccuracy,
    analysis.summaryTr,
    analysis.summaryEn,
    JSON.stringify(analysis.plies),
    analysis.engineVersion,
    analysis.aiProvider
  );

  const user = await getCurrentUser();
  if (user) {
    grantAchievement(user.id, "deep_thinker");
  }

  return NextResponse.json({
    ok: true,
    analysis: {
      id: analysisId,
      gameId: id,
      ...analysis,
    },
    cached: false,
  });
}
