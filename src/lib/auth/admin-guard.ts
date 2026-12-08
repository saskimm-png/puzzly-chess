import crypto from "node:crypto";
import { getCurrentUser, type AuthenticatedUser } from "@/lib/services/auth-service";
import { getDb } from "@/lib/db/sqlite";

export async function requireAdminUser(): Promise<AuthenticatedUser | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  if (user.role !== "admin" && user.role !== "moderator") return null;
  return user;
}

export function writeAuditLog(params: {
  actorId: string;
  action: string;
  targetType: string;
  targetId?: string | null;
  metadata?: unknown;
}): void {
  getDb()
    .prepare(
      `INSERT INTO audit_logs (id, actor_id, action, target_type, target_id, metadata_json)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      `aud_${crypto.randomUUID()}`,
      params.actorId,
      params.action,
      params.targetType,
      params.targetId ?? null,
      params.metadata ? JSON.stringify(params.metadata) : null
    );
}
