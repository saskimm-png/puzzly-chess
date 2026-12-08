import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/services/auth-service";
import { gameManager } from "@/lib/services/game-manager";
import { jsonError } from "@/lib/http/api-helpers";

const DrawSchema = z.object({
  action: z.enum(["offer", "accept", "decline"]),
  guestToken: z.string().optional().nullable(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = DrawSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid draw action.", 400, "VALIDATION_ERROR");
  }

  const user = await getCurrentUser();
  const actorId = user?.id ?? null;
  const guestToken = parsed.data.guestToken ?? null;

  const res =
    parsed.data.action === "offer"
      ? await gameManager.offerDraw(id, actorId, guestToken)
      : await gameManager.respondDraw(id, actorId, parsed.data.action === "accept", guestToken);

  if (!res.ok) {
    const status =
      res.error === "GAME_NOT_FOUND" ? 404 : res.error === "FORBIDDEN" ? 403 : 400;
    return NextResponse.json({ error: res.error, code: res.error }, { status });
  }

  return NextResponse.json({
    ok: true,
    declinedByAi: "declinedByAi" in res ? res.declinedByAi : false,
    game: "game" in res ? res.game : undefined,
  });
}
