import { NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword } from "@/lib/auth/security";
import { getDb } from "@/lib/db/sqlite";
import { ensureSeeded } from "@/lib/db/seed";
import { jsonError } from "@/lib/http/api-helpers";

const ResetSchema = z.object({
  token: z.string().min(10).max(200),
  password: z.string().min(8).max(128),
});

export async function POST(req: Request) {
  ensureSeeded();
  const body = await req.json().catch(() => null);
  const parsed = ResetSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Invalid input.", 400, "VALIDATION_ERROR");
  }

  const db = getDb();
  const row = db
    .prepare("SELECT id, reset_expires_at FROM users WHERE reset_token = ?")
    .get(parsed.data.token) as { id: string; reset_expires_at: string | null } | undefined;

  if (!row) {
    return jsonError("Reset token is invalid or has already been used.", 400, "INVALID_TOKEN");
  }

  if (row.reset_expires_at && new Date(row.reset_expires_at).getTime() < Date.now()) {
    return jsonError("Reset token has expired.", 400, "TOKEN_EXPIRED");
  }

  db.prepare(
    "UPDATE users SET password_hash = ?, reset_token = NULL, reset_expires_at = NULL, updated_at = datetime('now') WHERE id = ?"
  ).run(hashPassword(parsed.data.password), row.id);

  return NextResponse.json({ ok: true });
}
