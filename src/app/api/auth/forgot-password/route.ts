import { NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit, generateSecureToken } from "@/lib/auth/security";
import { getDb } from "@/lib/db/sqlite";
import { ensureSeeded } from "@/lib/db/seed";
import { sendTransactionalEmail } from "@/lib/services/email";
import { getRequestLocale, jsonError } from "@/lib/http/api-helpers";

const ForgotSchema = z.object({
  email: z.string().email().max(160),
});

export async function POST(req: Request) {
  ensureSeeded();
  const ip = req.headers.get("x-forwarded-for") || "local";
  const rl = checkRateLimit(`forgot:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return jsonError("Too many requests. Please try again later.", 429, "RATE_LIMITED");
  }

  const body = await req.json().catch(() => null);
  const parsed = ForgotSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Please enter a valid email address.", 400, "VALIDATION_ERROR");
  }

  const db = getDb();
  const cleanEmail = parsed.data.email.trim().toLowerCase();
  const user = db
    .prepare("SELECT id, preferred_language FROM users WHERE LOWER(email) = ?")
    .get(cleanEmail) as { id: string; preferred_language: "tr" | "en" } | undefined;

  let emailDelivery = null;
  if (user) {
    const token = generateSecureToken(24);
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    db.prepare(
      "UPDATE users SET reset_token = ?, reset_expires_at = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(token, expiresAt, user.id);

    const locale = user.preferred_language || (await getRequestLocale());
    emailDelivery = await sendTransactionalEmail({
      to: cleanEmail,
      locale,
      type: "reset",
      token,
    });
  }

  // Always return ok=true so account existence isn't leaked via timing/status in prod
  return NextResponse.json({
    ok: true,
    emailDelivery: process.env.NODE_ENV !== "production" ? emailDelivery : undefined,
  });
}
