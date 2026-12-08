import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminUser, writeAuditLog } from "@/lib/auth/admin-guard";
import { getDb } from "@/lib/db/sqlite";
import { jsonError } from "@/lib/http/api-helpers";

const AdminUserPatchSchema = z.object({
  isBanned: z.boolean().optional(),
  banReason: z.string().max(240).optional(),
  role: z.enum(["user", "moderator", "admin"]).optional(),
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
  if (id === admin.id) {
    return jsonError("Cannot modify your own administrative status.", 400, "SELF_ACTION");
  }

  const body = await req.json().catch(() => null);
  const parsed = AdminUserPatchSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid update payload.", 400, "VALIDATION_ERROR");
  }

  const db = getDb();
  const target = db.prepare("SELECT id, role FROM users WHERE id = ?").get(id) as
    | { id: string; role: string }
    | undefined;
  if (!target) {
    return jsonError("User not found.", 404, "USER_NOT_FOUND");
  }

  if (parsed.data.role && admin.role !== "admin") {
    return jsonError("Only full admins can change user roles.", 403, "FORBIDDEN");
  }

  db.prepare(
    `UPDATE users SET
      is_banned = COALESCE(?, is_banned),
      ban_reason = COALESCE(?, ban_reason),
      role = COALESCE(?, role),
      updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    typeof parsed.data.isBanned === "boolean" ? (parsed.data.isBanned ? 1 : 0) : null,
    parsed.data.banReason ?? null,
    parsed.data.role ?? null,
    id
  );

  writeAuditLog({
    actorId: admin.id,
    action: "admin_update_user",
    targetType: "user",
    targetId: id,
    metadata: parsed.data,
  });

  return NextResponse.json({ ok: true });
}
