import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/services/auth-service";
import { ensureSeeded } from "@/lib/db/seed";
import { gameManager } from "@/lib/services/game-manager";
import { getBotLevel } from "@/lib/chess/bot-levels";
import { getPresetByLabel, resolveTimeControl } from "@/lib/chess/time-controls";
import { jsonError } from "@/lib/http/api-helpers";

const CreateAiSchema = z.object({
  level: z.number().int().min(1).max(8).default(4),
  color: z.enum(["w", "b", "random"]).default("w"),
  timeControl: z.string().default("10+0"), // or "untimed"
  minutes: z.number().min(0).max(180).optional(),
  increment: z.number().int().min(0).max(120).optional(),
});

export async function POST(req: Request) {
  ensureSeeded();
  const body = await req.json().catch(() => ({}));
  const parsed = CreateAiSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Invalid parameters.", 400, "VALIDATION_ERROR");
  }

  const user = await getCurrentUser();
  const bot = getBotLevel(parsed.data.level);
  const guestToken = user ? null : `gst_${crypto.randomBytes(16).toString("hex")}`;

  const chosenHumanColor: "w" | "b" =
    parsed.data.color === "random"
      ? Math.random() < 0.5
        ? "w"
        : "b"
      : parsed.data.color;
  const aiColor: "w" | "b" = chosenHumanColor === "w" ? "b" : "w";

  let tcLabel = "10+0";
  let category: "bullet" | "blitz" | "rapid" | "custom" = "rapid";
  let initialMs = 600_000;
  let incrementMs = 0;

  if (parsed.data.timeControl === "untimed" || parsed.data.minutes === 0) {
    tcLabel = "Untimed";
    category = "custom";
    initialMs = 0;
    incrementMs = 0;
  } else if (typeof parsed.data.minutes === "number") {
    const tc = resolveTimeControl(parsed.data.minutes, parsed.data.increment ?? 0);
    tcLabel = tc.label;
    category = tc.category;
    initialMs = tc.initialMs;
    incrementMs = tc.incrementMs;
  } else {
    const preset = getPresetByLabel(parsed.data.timeControl);
    if (preset) {
      tcLabel = preset.label;
      category = preset.category;
      initialMs = preset.initialMs;
      incrementMs = preset.incrementMs;
    }
  }

  const botName = `Stockfish Lv.${bot.level} (${bot.nameEn})`;
  const humanName = user ? user.username : "Guest";

  const game = gameManager.createGame({
    mode: "ai",
    category,
    timeControlLabel: tcLabel,
    initialMs,
    incrementMs,
    rated: false,
    whiteId: chosenHumanColor === "w" ? user?.id ?? null : null,
    blackId: chosenHumanColor === "b" ? user?.id ?? null : null,
    whiteName: chosenHumanColor === "w" ? humanName : botName,
    blackName: chosenHumanColor === "b" ? humanName : botName,
    isVsAi: true,
    aiLevel: bot.level,
    aiColor,
    guestToken,
  });

  return NextResponse.json(
    {
      ok: true,
      game,
      guestToken,
      humanColor: chosenHumanColor,
    },
    { status: 201 }
  );
}
