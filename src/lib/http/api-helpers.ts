import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth/security";
import { normalizeLocale, type Locale } from "@/lib/i18n/types";
import { getSiteUrl } from "./site-url";

export const LOCALE_COOKIE_NAME = "puzzly_locale";

export async function getClientIp(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return h.get("x-real-ip") || "127.0.0.1";
}

export async function getRequestLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(LOCALE_COOKIE_NAME)?.value;
  return normalizeLocale(raw);
}

export function attachSessionCookie(res: NextResponse, token: string): NextResponse {
  const isHttps = getSiteUrl().startsWith("https://");
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: 60 * 60 * 24 * 14, // 14 days
  });
  return res;
}

export function clearSessionCookie(res: NextResponse): NextResponse {
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}

export function jsonError(message: string, status = 400, code?: string) {
  return NextResponse.json({ error: message, code: code ?? "ERROR" }, { status });
}
