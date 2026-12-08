import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/services/auth-service";
import { gameManager } from "@/lib/services/game-manager";
import { jsonError } from "@/lib/http/api-helpers";

const MoveSchema = z.object({
  from: z.string().regex(/^[a-h][1-8]$/),
  to: z.string().regex(/^[a-h][1-8]$/),
  promotion: z.enum(["q", "r", "b", "n"]).optional(),
  guestToken: z.string().optional().nullable(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = MoveSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid move coordinates.", 400, "INVALID_MOVE_FORMAT");
  }

  const user = await getCurrentUser();
  const result = await gameManager.makeMove({
    gameId: id,
    actorId: user?.id ?? null,
    guestToken: parsed.data.guestToken ?? null,
    from: parsed.data.from,
    to: parsed.data.to,
    promotion: parsed.data.promotion,
  });

  if (!result.ok) {
    const status =
      result.error === "GAME_NOT_FOUND"
        ? 404
        : result.error === "FORBIDDEN"
          ? 403
          : 400;
    return NextResponse.json(
      { error: result.error, code: result.error, game: result.game },
      { status }
    );
  }

  return NextResponse.json({ ok: true, game: result.game });
}
