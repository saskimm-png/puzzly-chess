import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/services/auth-service";
import { gameManager } from "@/lib/services/game-manager";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await req.json().catch(() => ({}));
  const guestToken = typeof body?.guestToken === "string" ? body.guestToken : null;
  const user = await getCurrentUser();

  const res = await gameManager.resignGame(id, user?.id ?? null, guestToken);
  if (!res.ok) {
    const status =
      res.error === "GAME_NOT_FOUND" ? 404 : res.error === "FORBIDDEN" ? 403 : 400;
    return NextResponse.json({ error: res.error, code: res.error }, { status });
  }
  return NextResponse.json({ ok: true, game: "game" in res ? res.game : undefined });
}
