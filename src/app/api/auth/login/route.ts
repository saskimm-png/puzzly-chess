import { NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/lib/auth/security";
import { authenticateWithPassword } from "@/lib/services/auth-service";
import { attachSessionCookie } from "@/lib/http/api-helpers";

const LoginSchema = z
  .object({
    identifier: z.string().min(2).max(160).optional(),
    emailOrUsername: z.string().min(2).max(160).optional(),
    password: z.string().min(1).max(128),
  })
  .refine((d) => Boolean(d.identifier || d.emailOrUsername), {
    message: "Email or username is required.",
  });

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for") || "local";
  const rl = checkRateLimit(`login:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Please wait a minute." },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid login input." }, { status: 400 });
  }

  const idVal = (parsed.data.identifier || parsed.data.emailOrUsername || "").trim();
  const result = await authenticateWithPassword(idVal, parsed.data.password);
  if ("error" in result) {
    if (result.error === "BANNED") {
      return NextResponse.json(
        { error: `Account suspended: ${result.reason || "Policy violation"}` },
        { status: 403 }
      );
    }
    return NextResponse.json({ error: "Invalid email/username or password." }, { status: 401 });
  }

  const res = NextResponse.json({
    ok: true,
    user: { id: result.userId, username: result.username, role: result.role },
  });

  return attachSessionCookie(res, result.token);
}
