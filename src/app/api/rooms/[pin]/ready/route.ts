import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/services/auth-service";
import { getDb } from "@/lib/db/sqlite";
import { gameManager } from "@/lib/services/game-manager";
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
        creator_id: string;
        guest_id: string | null;
        creator_ready: number;
        guest_ready: number;
        status: string;
      }
    | undefined;

  if (!room || room.status !== "waiting") {
    return jsonError("Room is not in waiting state.", 400, "INVALID_ROOM_STATE");
  }

  if (room.creator_id === user.id) {
    const nextReady = room.creator_ready === 1 ? 0 : 1;
    db.prepare("UPDATE private_rooms SET creator_ready = ? WHERE id = ?").run(nextReady, room.id);
    gameManager.broadcastRoom(pin, { type: "room_updated", pin });
    return NextResponse.json({ ok: true, ready: nextReady === 1 });
  }

  if (room.guest_id === user.id) {
    const nextReady = room.guest_ready === 1 ? 0 : 1;
    db.prepare("UPDATE private_rooms SET guest_ready = ? WHERE id = ?").run(nextReady, room.id);
    gameManager.broadcastRoom(pin, { type: "room_updated", pin });
    return NextResponse.json({ ok: true, ready: nextReady === 1 });
  }

  return jsonError("You are not a member of this room.", 403, "FORBIDDEN");
}
