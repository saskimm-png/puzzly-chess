import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/sqlite";
import { ensureSeeded } from "@/lib/db/seed";
import { getStockfishHealth } from "@/lib/engine/stockfish";

export async function GET() {
  ensureSeeded();
  let dbOk = false;
  let counts = { users: 0, games: 0, puzzles: 0, lessons: 0, tournaments: 0 };

  try {
    const db = getDb();
    counts = {
      users: (db.prepare("SELECT COUNT(*) AS c FROM users").get() as { c: number }).c,
      games: (db.prepare("SELECT COUNT(*) AS c FROM games WHERE status = 'completed'").get() as { c: number }).c,
      puzzles: (db.prepare("SELECT COUNT(*) AS c FROM puzzles").get() as { c: number }).c,
      lessons: (db.prepare("SELECT COUNT(*) AS c FROM lessons").get() as { c: number }).c,
      tournaments: (db.prepare("SELECT COUNT(*) AS c FROM tournaments").get() as { c: number }).c,
    };
    dbOk = true;
  } catch {
    dbOk = false;
  }

  const engine = await getStockfishHealth();

  return NextResponse.json({
    ok: dbOk && engine.available,
    database: dbOk ? "sqlite-ok" : "error",
    engine,
    integrations: {
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      googleOAuthConfigured: Boolean(
        process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim()
      ),
      emailConfigured: Boolean(process.env.RESEND_API_KEY?.trim() || process.env.SMTP_HOST?.trim()),
      postgresConfigured: Boolean(process.env.DATABASE_URL?.trim()),
    },
    counts,
    timestamp: new Date().toISOString(),
  });
}
