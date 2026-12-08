import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/services/auth-service";
import { getDb } from "@/lib/db/sqlite";
import { jsonError } from "@/lib/http/api-helpers";

const ReportSchema = z.object({
  reportedUserId: z.string().min(3),
  gameId: z.string().optional(),
  reason: z.enum(["fair_play", "harassment", "stalling", "other"]),
  details: z.string().min(5).max(800),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError("Authentication required to submit a report.", 401, "UNAUTHORIZED");
  }

  const body = await req.json().catch(() => null);
  const parsed = ReportSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Invalid report.", 400, "VALIDATION_ERROR");
  }

  if (parsed.data.reportedUserId === user.id) {
    return jsonError("You cannot report yourself.", 400, "INVALID_TARGET");
  }

  const db = getDb();
  const targetExists = db
    .prepare("SELECT 1 FROM users WHERE id = ?")
    .get(parsed.data.reportedUserId);
  if (!targetExists) {
    return jsonError("Reported user does not exist.", 404, "USER_NOT_FOUND");
  }

  const id = `rep_${crypto.randomUUID()}`;
  db.prepare(
    `INSERT INTO reports (id, reporter_id, reported_user_id, game_id, reason, details, status)
     VALUES (?, ?, ?, ?, ?, ?, 'open')`
  ).run(
    id,
    user.id,
    parsed.data.reportedUserId,
    parsed.data.gameId ?? null,
    parsed.data.reason,
    parsed.data.details.trim()
  );

  return NextResponse.json({ ok: true, reportId: id }, { status: 201 });
}
