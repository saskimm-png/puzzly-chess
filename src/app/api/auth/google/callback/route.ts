import { NextRequest, NextResponse } from "next/server";
import { signSessionToken } from "@/lib/auth/security";
import { getDb } from "@/lib/db/sqlite";
import { ensureSeeded } from "@/lib/db/seed";
import { registerUserAccount } from "@/lib/services/auth-service";
import { attachSessionCookie } from "@/lib/http/api-helpers";

export async function GET(req: NextRequest) {
  ensureSeeded();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const redirectUri =
    process.env.GOOGLE_REDIRECT_URI?.trim() || `${siteUrl}/api/auth/google/callback`;

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(`${siteUrl}/login?error=google_unconfigured`);
  }

  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const expectedState = req.cookies.get("puzzly_oauth_state")?.value;

  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(`${siteUrl}/login?error=oauth_state_invalid`);
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });
    if (!tokenRes.ok) {
      return NextResponse.redirect(`${siteUrl}/login?error=oauth_token_failed`);
    }
    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      return NextResponse.redirect(`${siteUrl}/login?error=oauth_token_missing`);
    }

    const userRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    if (!userRes.ok) {
      return NextResponse.redirect(`${siteUrl}/login?error=oauth_userinfo_failed`);
    }
    const gUser = (await userRes.json()) as {
      sub: string;
      email?: string;
      name?: string;
    };
    if (!gUser.email || !gUser.sub) {
      return NextResponse.redirect(`${siteUrl}/login?error=oauth_email_missing`);
    }

    const db = getDb();
    let existing = db
      .prepare(
        `SELECT u.id, u.role, u.is_banned, p.username
         FROM users u JOIN profiles p ON p.user_id = u.id
         WHERE u.google_id = ? OR LOWER(u.email) = ?`
      )
      .get(gUser.sub, gUser.email.toLowerCase()) as
      | { id: string; role: "user" | "moderator" | "admin"; is_banned: number; username: string }
      | undefined;

    if (existing?.is_banned === 1) {
      return NextResponse.redirect(`${siteUrl}/login?error=banned`);
    }

    if (!existing) {
      const baseSlug =
        gUser.email
          .split("@")[0]
          .replace(/[^a-zA-Z0-9_]/g, "_")
          .slice(0, 16) || "player";
      const username = `${baseSlug}_${Math.floor(100 + Math.random() * 900)}`;
      const created = registerUserAccount({
        email: gUser.email,
        username,
        displayName: gUser.name || username,
        googleId: gUser.sub,
        emailVerified: true,
      });
      existing = {
        id: created.userId,
        role: "user",
        is_banned: 0,
        username: created.username,
      };
    } else {
      db.prepare("UPDATE users SET google_id = ?, email_verified = 1 WHERE id = ?").run(
        gUser.sub,
        existing.id
      );
    }

    const sessionToken = await signSessionToken({
      userId: existing.id,
      role: existing.role,
      username: existing.username,
    });

    const res = NextResponse.redirect(`${siteUrl}/profile`);
    res.cookies.delete("puzzly_oauth_state");
    return attachSessionCookie(res, sessionToken);
  } catch {
    return NextResponse.redirect(`${siteUrl}/login?error=oauth_failed`);
  }
}
