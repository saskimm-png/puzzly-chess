import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/services/auth-service";
import { getDb } from "@/lib/db/sqlite";
import { ensureSeeded } from "@/lib/db/seed";
import { gameManager } from "@/lib/services/game-manager";
import { jsonError } from "@/lib/http/api-helpers";

export async function GET(
  _req: Request,
  context: { params: Promise<{ pin: string }> }
) {
  ensureSeeded();
  const user = await getCurrentUser();
  if (!user) {
    return jsonError("Authentication required.", 401, "UNAUTHORIZED");
  }

  const { pin: rawPin } = await context.params;
  const pin = rawPin.trim().toUpperCase();
  gameManager.cleanupExpiredRooms();

  const db = getDb();
  const room = db
    .prepare(
      `SELECT r.*,
              cp.username AS creator_username, cp.display_name AS creator_display_name, cp.avatar_url AS creator_avatar,
              gp.username AS guest_username, gp.display_name AS guest_display_name, gp.avatar_url AS guest_avatar
       FROM private_rooms r
       JOIN profiles cp ON cp.user_id = r.creator_id
       LEFT JOIN profiles gp ON gp.user_id = r.guest_id
       WHERE r.pin = ?`
    )
    .get(pin) as Record<string, unknown> | undefined;

  if (!room) {
    return jsonError("Room not found.", 404, "ROOM_NOT_FOUND");
  }

  if (
    room.creator_id !== user.id &&
    room.guest_id &&
    room.guest_id !== user.id
  ) {
    return jsonError("You do not have access to this private room.", 403, "FORBIDDEN");
  }

  return NextResponse.json({
    room: {
      id: room.id,
      pin: room.pin,
      creatorId: room.creator_id,
      creatorUsername: room.creator_username,
      creatorDisplayName: room.creator_display_name,
      creatorAvatar: room.creator_avatar,
      creatorColorPref: room.creator_color_pref,
      creatorReady: Number(room.creator_ready) === 1,
      guestId: room.guest_id,
      guestUsername: room.guest_username ?? null,
      guestDisplayName: room.guest_display_name ?? null,
      guestAvatar: room.guest_avatar ?? null,
      guestReady: Number(room.guest_ready) === 1,
      timeControlLabel: room.time_control_label,
      initialMs: Number(room.initial_ms),
      incrementMs: Number(room.increment_ms),
      rated: false,
      status: room.status,
      gameId: room.game_id ?? null,
      expiresAt: room.expires_at,
    },
  });
}
