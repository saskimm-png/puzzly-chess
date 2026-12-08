import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/sqlite";
import { ensureSeeded } from "@/lib/db/seed";

export async function POST(req: Request) {
  ensureSeeded();
  const body = await req.json().catch(() => null);
  const token = typeof body?.token === "string" ? body.token.trim() : "";
  if (!token) {
    return NextResponse.json({ error: "Verification token is required." }, { status: 400 });
  }
  const db = getDb();
  const row = db
    .prepare("SELECT id FROM users WHERE verification_token = ?")
    .get(token) as { id: string } | undefined;

  if (!row) {
    return NextResponse.json({ error: "Invalid or expired verification token." }, { status: 400 });
  }

  db.prepare(
    "UPDATE users SET email_verified = 1, verification_token = NULL, updated_at = datetime('now') WHERE id = ?"
  ).run(row.id);

  return NextResponse.json({ ok: true });
}
