import { NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit, signSessionToken } from "@/lib/auth/security";
import { registerUserAccount } from "@/lib/services/auth-service";
import { sendTransactionalEmail } from "@/lib/services/email";
import { normalizeLocale } from "@/lib/i18n/types";
import { attachSessionCookie } from "@/lib/http/api-helpers";

const RegisterSchema = z.object({
  email: z.string().email().max(160),
  username: z
    .string()
    .min(3)
    .max(24)
    .regex(/^[a-zA-Z0-9_]+$/, "Username may only contain letters, numbers, and underscores."),
  displayName: z.string().min(2).max(40).optional(),
  password: z.string().min(8).max(128),
  preferredLanguage: z.enum(["tr", "en"]).optional(),
});

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for") || "local";
  const rl = checkRateLimit(`reg:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many registration attempts. Please try again shortly." },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const parsed = RegisterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid registration fields." },
        { status: 400 }
      );
    }

    const locale = normalizeLocale(parsed.data.preferredLanguage);
    const created = registerUserAccount({
      email: parsed.data.email,
      username: parsed.data.username,
      displayName: parsed.data.displayName,
      password: parsed.data.password,
      preferredLanguage: locale,
    });

    const mail = await sendTransactionalEmail({
      to: parsed.data.email,
      locale,
      type: "verify",
      token: created.verificationToken,
    });

    const token = await signSessionToken({
      userId: created.userId,
      role: "user",
      username: created.username,
    });

    const res = NextResponse.json({
      ok: true,
      user: {
        id: created.userId,
        username: created.username,
        emailVerified: false,
      },
      emailDelivery: mail,
    });

    return attachSessionCookie(res, token);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "UNKNOWN";
    if (msg === "EMAIL_EXISTS") {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }
    if (msg === "USERNAME_EXISTS") {
      return NextResponse.json({ error: "This username is already taken." }, { status: 409 });
    }
    return NextResponse.json({ error: "Registration failed." }, { status: 500 });
  }
}
