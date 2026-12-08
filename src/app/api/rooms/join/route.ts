import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/services/auth-service";
import { getDb } from "@/lib/db/sqlite";
import { ensureSeeded } from "@/lib/db/seed";
import { gameManager } from "@/lib/services/game-manager";
import { jsonError } from "@/lib/http/api-helpers";

const JoinRoomSchema = z.object({
  pin: z.string().min(4).max(12),
});

export async function POST(req: Request) {
  ensureSeeded();
  const user = await getCurrentUser();
  if (!user) {
    return jsonError("Authentication is required to join a private room.", 401, "UNAUTHORIZED");
  }

  const body = await req.json().catch(() => null);
  const parsed = JoinRoomSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Please enter a valid room PIN.", 400, "VALIDATION_ERROR");
  }

  const pin = parsed.data.pin.trim().toUpperCase();
  gameManager.cleanupExpiredRooms();

  const db = getDb();
  const room = db.prepare("SELECT * FROM private_rooms WHERE pin = ?").get(pin) as
    | {
        id: string;
        pin: string;
        creator_id: string;
        guest_id: string | null;
        status: string;
        game_id: string | null;
        expires_at: string;
      }
    | undefined;

  if (!room) {
    return jsonError("Private room not found. Check your PIN.", 404, "ROOM_NOT_FOUND");
  }

  if (room.status === "expired" || new Date(room.expires_at).getTime() <= Date.now()) {
    db.prepare("UPDATE private_rooms SET status = 'expired' WHERE id = ?").run(room.id);
    return jsonError("This private room has expired.", 410, "ROOM_EXPIRED");
  }

  if (room.status === "active" && room.game_id) {
    if (room.creator_id === user.id || room.guest_id === user.id) {
      return NextResponse.json({ ok: true, pin, status: "active", gameId: room.game_id });
    }
    return jsonError("This private room is already in a match.", 403, "ROOM_FULL");
  }

  if (room.status !== "waiting") {
    return jsonError("This room is no longer accepting players.", 400, "ROOM_CLOSED");
  }

  if (room.creator_id !== user.id) {
    if (room.guest_id && room.guest_id !== user.id) {
      return jsonError("This private room already has two players.", 403, "ROOM_FULL");
    }
    if (!room.guest_id) {
      db.prepare("UPDATE private_rooms SET guest_id = ?, guest_ready = 1 WHERE id = ?").run(
        user.id,
        room.id
      );
      gameManager.broadcastRoom(pin, {
        type: "room_updated",
        pin,
        guestJoined: user.username,
      });
    }
  }

  return NextResponse.json({ ok: true, pin, status: room.status, gameId: room.game_id });
}
