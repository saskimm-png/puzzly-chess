import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/services/auth-service";
import { getDb } from "@/lib/db/sqlite";
import { jsonError } from "@/lib/http/api-helpers";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError("Authentication required.", 401, "UNAUTHORIZED");
  }

  getDb().prepare("DELETE FROM matchmaking_queue WHERE user_id = ?").run(user.id);
  return NextResponse.json({ ok: true, cancelled: true });
}
