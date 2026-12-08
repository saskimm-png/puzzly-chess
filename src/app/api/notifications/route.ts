import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/services/auth-service";
import { getDb } from "@/lib/db/sqlite";
import { jsonError } from "@/lib/http/api-helpers";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError("Authentication required.", 401, "UNAUTHORIZED");
  }

  const notifications = getDb()
    .prepare(
      "SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30"
    )
    .all(user.id);

  return NextResponse.json({ notifications });
}

export async function PATCH() {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError("Authentication required.", 401, "UNAUTHORIZED");
  }

  getDb()
    .prepare("UPDATE notifications SET is_read = 1 WHERE user_id = ?")
    .run(user.id);

  return NextResponse.json({ ok: true });
}
