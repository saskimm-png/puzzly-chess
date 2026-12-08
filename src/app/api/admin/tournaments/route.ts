import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminUser, writeAuditLog } from "@/lib/auth/admin-guard";
import { getDb } from "@/lib/db/sqlite";
import { resolveTimeControl } from "@/lib/chess/time-controls";
import { jsonError } from "@/lib/http/api-helpers";

const CreateTournamentSchema = z.object({
  titleTr: z.string().min(3).max(100),
  titleEn: z.string().min(3).max(100),
  descriptionTr: z.string().min(5).max(400),
  descriptionEn: z.string().min(5).max(400),
  format: z.enum(["arena", "swiss"]),
  minutes: z.number().min(1).max(60),
  increment: z.number().int().min(0).max(30),
  maxPlayers: z.number().int().min(4).max(512).default(64),
  roundsTotal: z.number().int().min(2).max(15).default(5),
  durationMinutes: z.number().int().min(10).max(240).default(45),
  startsAt: z.string().min(10),
  rated: z.boolean().default(true),
  isDailyRecurring: z.boolean().default(false),
});

export async function POST(req: Request) {
  const admin = await requireAdminUser();
  if (!admin) {
    return jsonError("Administrator access required.", 403, "FORBIDDEN");
  }

  const body = await req.json().catch(() => null);
  const parsed = CreateTournamentSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Invalid tournament config.", 400, "VALIDATION_ERROR");
  }

  const d = parsed.data;
  const tc = resolveTimeControl(d.minutes, d.increment);
  const startDate = new Date(d.startsAt);
  if (Number.isNaN(startDate.getTime())) {
    return jsonError("Invalid start date.", 400, "INVALID_DATE");
  }
  const endDate = new Date(startDate.getTime() + d.durationMinutes * 60_000);
  const id = `trn_${crypto.randomUUID().slice(0, 12)}`;
  const slug = `trn-${d.titleEn.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 32)}-${Date.now().toString(36)}`;

  getDb()
    .prepare(
      `INSERT INTO tournaments (
        id, slug, title_tr, title_en, description_tr, description_en, format, category,
        time_control_label, initial_ms, increment_ms, rated, max_players, rounds_total,
        duration_minutes, status, starts_at, ends_at, is_daily_recurring, timezone, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Europe/Istanbul', ?)`
    )
    .run(
      id,
      slug,
      d.titleTr,
      d.titleEn,
      d.descriptionTr,
      d.descriptionEn,
      d.format,
      tc.category === "custom" ? "rapid" : tc.category,
      tc.label,
      tc.initialMs,
      tc.incrementMs,
      d.rated ? 1 : 0,
      d.maxPlayers,
      d.roundsTotal,
      d.durationMinutes,
      startDate.getTime() <= Date.now() ? "live" : "upcoming",
      startDate.toISOString(),
      endDate.toISOString(),
      d.isDailyRecurring ? 1 : 0,
      admin.id
    );

  writeAuditLog({
    actorId: admin.id,
    action: "admin_create_tournament",
    targetType: "tournament",
    targetId: id,
    metadata: { titleEn: d.titleEn, format: d.format, tc: tc.label },
  });

  return NextResponse.json({ ok: true, id, slug }, { status: 201 });
}
