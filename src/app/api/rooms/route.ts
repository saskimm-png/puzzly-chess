import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/services/auth-service";
import { getDb } from "@/lib/db/sqlite";
import { ensureSeeded } from "@/lib/db/seed";
import { generateRoomPin } from "@/lib/auth/security";
import { getPresetByLabel, resolveTimeControl } from "@/lib/chess/time-controls";
import { jsonError } from "@/lib/http/api-helpers";

const CreateRoomSchema = z.object({
  colorPref: z.enum(["w", "b", "random"]).default("random"),
  timeControl: z.string().optional(),
  minutes: z.number().min(0.5).max(180).optional(),
  increment: z.number().int().min(0).max(120).optional(),
  rated: z.boolean().optional(),
});

export async function POST(req: Request) {
  ensureSeeded();
  const user = await getCurrentUser();
  if (!user) {
    return jsonError("Authentication is required to create a private room.", 401, "UNAUTHORIZED");
  }

  const body = await req.json().catch(() => ({}));
  const parsed = CreateRoomSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid room settings.", 400, "VALIDATION_ERROR");
  }

  let tcLabel = "5+0";
  let initialMs = 300_000;
  let incrementMs = 0;

  if (typeof parsed.data.minutes === "number") {
    const tc = resolveTimeControl(parsed.data.minutes, parsed.data.increment ?? 0);
    tcLabel = tc.label;
    initialMs = tc.initialMs;
    incrementMs = tc.incrementMs;
  } else if (parsed.data.timeControl) {
    const preset = getPresetByLabel(parsed.data.timeControl);
    if (preset) {
      tcLabel = preset.label;
      initialMs = preset.initialMs;
      incrementMs = preset.incrementMs;
    }
  }

  const db = getDb();
  let pin = generateRoomPin();
  for (let i = 0; i < 6; i++) {
    const exists = db.prepare("SELECT 1 FROM private_rooms WHERE pin = ?").get(pin);
    if (!exists) break;
    pin = generateRoomPin();
  }

  const id = `rm_${crypto.randomUUID()}`;
  const expiresAt = new Date(Date.now() + 30 * 60_000).toISOString();

  db.prepare(
    `INSERT INTO private_rooms (
      id, pin, creator_id, creator_color_pref, creator_ready, guest_ready,
      time_control_label, initial_ms, increment_ms, rated, status, expires_at
    ) VALUES (?, ?, ?, ?, 1, 0, ?, ?, ?, 0, 'waiting', ?)`
  ).run(id, pin, user.id, parsed.data.colorPref, tcLabel, initialMs, incrementMs, expiresAt);

  return NextResponse.json(
    {
      ok: true,
      room: {
        id,
        pin,
        creatorId: user.id,
        creatorUsername: user.username,
        colorPref: parsed.data.colorPref,
        timeControlLabel: tcLabel,
        initialMs,
        incrementMs,
        rated: false,
        status: "waiting",
        expiresAt,
      },
    },
    { status: 201 }
  );
}
