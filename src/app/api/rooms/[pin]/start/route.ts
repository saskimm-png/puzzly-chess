import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/services/auth-service";
import { getDb } from "@/lib/db/sqlite";
import { gameManager } from "@/lib/services/game-manager";
import { resolveTimeControl } from "@/lib/chess/time-controls";
import { jsonError } from "@/lib/http/api-helpers";

export async function POST(
  _req: Request,
  context: { params: Promise<{ pin: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError("Authentication required.", 401, "UNAUTHORIZED");
  }

  const { pin: rawPin } = await context.params;
  const pin = rawPin.trim().toUpperCase();
  const db = getDb();
  const room = db.prepare("SELECT * FROM private_rooms WHERE pin = ?").get(pin) as
    | {
        id: string;
        pin: string;
        creator_id: string;
        guest_id: string | null;
        creator_color_pref: "w" | "b" | "random";
        creator_ready: number;
        guest_ready: number;
        time_control_label: string;
        initial_ms: number;
        increment_ms: number;
        status: string;
        game_id: string | null;
      }
    | undefined;

  if (!room) {
    return jsonError("Room not found.", 404, "ROOM_NOT_FOUND");
  }
  if (room.creator_id !== user.id) {
    return jsonError("Only the room host can start the match.", 403, "FORBIDDEN");
  }
  if (room.status === "active" && room.game_id) {
    return NextResponse.json({ ok: true, gameId: room.game_id });
  }
  if (room.status !== "waiting") {
    return jsonError("Room is not in waiting state.", 400, "INVALID_ROOM_STATE");
  }
  if (!room.guest_id) {
    return jsonError("Waiting for your friend to join before starting.", 400, "GUEST_MISSING");
  }
  if (room.creator_ready !== 1 || room.guest_ready !== 1) {
    return jsonError("Both players must be ready before starting.", 400, "NOT_READY");
  }

  const creatorPlaysWhite =
    room.creator_color_pref === "w"
      ? true
      : room.creator_color_pref === "b"
        ? false
        : Math.random() < 0.5;

  const whiteId = creatorPlaysWhite ? room.creator_id : room.guest_id;
  const blackId = creatorPlaysWhite ? room.guest_id : room.creator_id;
  const tc = resolveTimeControl(room.initial_ms / 60_000, room.increment_ms / 1000);

  const game = gameManager.createGame({
    mode: "friend",
    category: tc.category,
    timeControlLabel: room.time_control_label,
    initialMs: room.initial_ms,
    incrementMs: room.increment_ms,
    rated: false,
    whiteId,
    blackId,
    roomPin: room.pin,
  });

  db.prepare(
    "UPDATE private_rooms SET status = 'active', game_id = ? WHERE id = ?"
  ).run(game.id, room.id);

  const payload = { type: "room_started", pin: room.pin, gameId: game.id };
  gameManager.broadcastRoom(room.pin, payload);
  gameManager.sendToUser(room.creator_id, payload);
  gameManager.sendToUser(room.guest_id, payload);

  return NextResponse.json({ ok: true, gameId: game.id });
}
