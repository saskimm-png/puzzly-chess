import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/services/auth-service";
import { getDb } from "@/lib/db/sqlite";
import { LOCALE_COOKIE_NAME } from "@/lib/http/api-helpers";

const LocaleSchema = z.object({
  locale: z.enum(["tr", "en"]),
});

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = LocaleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Unsupported locale" }, { status: 400 });
  }

  const user = await getCurrentUser();
  if (user) {
    getDb()
      .prepare("UPDATE users SET preferred_language = ?, updated_at = datetime('now') WHERE id = ?")
      .run(parsed.data.locale, user.id);
  }

  const res = NextResponse.json({ ok: true, locale: parsed.data.locale });
  res.cookies.set(LOCALE_COOKIE_NAME, parsed.data.locale, {
    httpOnly: false,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return res;
}
