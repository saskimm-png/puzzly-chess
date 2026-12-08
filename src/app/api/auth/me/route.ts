import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/services/auth-service";
import { getDb } from "@/lib/db/sqlite";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ user: null });
  }
  const db = getDb();
  const ratings = db
    .prepare(
      "SELECT category, rating, peak_rating, games_played, wins, losses, draws FROM ratings WHERE user_id = ?"
    )
    .all(user.id);
  const unreadCount = (
    db
      .prepare("SELECT COUNT(*) AS cnt FROM notifications WHERE user_id = ? AND is_read = 0")
      .get(user.id) as { cnt: number }
  ).cnt;

  return NextResponse.json({ user, ratings, unreadNotifications: unreadCount });
}
