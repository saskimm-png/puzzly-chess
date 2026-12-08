import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminUser, writeAuditLog } from "@/lib/auth/admin-guard";
import { getDb } from "@/lib/db/sqlite";
import { jsonError } from "@/lib/http/api-helpers";

const ReportPatchSchema = z.object({
  status: z.enum(["open", "reviewed", "dismissed", "actioned"]),
  resolutionNote: z.string().max(500).optional(),
  banReportedUser: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdminUser();
  if (!admin) {
    return jsonError("Administrator access required.", 403, "FORBIDDEN");
  }

  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = ReportPatchSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid report update.", 400, "VALIDATION_ERROR");
  }

  const db = getDb();
  const rep = db
    .prepare("SELECT id, reported_user_id FROM reports WHERE id = ?")
    .get(id) as { id: string; reported_user_id: string } | undefined;

  if (!rep) {
    return jsonError("Report not found.", 404, "REPORT_NOT_FOUND");
  }

  db.prepare(
    `UPDATE reports SET
      status = ?,
      resolution_note = COALESCE(?, resolution_note),
      reviewed_by = ?,
      reviewed_at = datetime('now')
     WHERE id = ?`
  ).run(parsed.data.status, parsed.data.resolutionNote ?? null, admin.id, id);

  if (parsed.data.banReportedUser) {
    db.prepare(
      "UPDATE users SET is_banned = 1, ban_reason = ?, updated_at = datetime('now') WHERE id = ? AND role != 'admin'"
    ).run(parsed.data.resolutionNote || "Fair-play violation confirmed by moderator", rep.reported_user_id);
  }

  writeAuditLog({
    actorId: admin.id,
    action: "admin_resolve_report",
    targetType: "report",
    targetId: id,
    metadata: parsed.data,
  });

  return NextResponse.json({ ok: true });
}
