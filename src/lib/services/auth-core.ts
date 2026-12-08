import crypto from "node:crypto";
import { getDb } from "@/lib/db/sqlite";
import { ensureSeeded } from "@/lib/db/seed";
import {
  generateSecureToken,
  hashPassword,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from "@/lib/auth/security";
import type { Locale } from "@/lib/i18n/types";

export interface AuthenticatedUser {
  id: string;
  email: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  role: "user" | "moderator" | "admin";
  emailVerified: boolean;
  preferredLanguage: Locale;
  isBanned: boolean;
  boardTheme: string;
  pieceSet: string;
  soundEnabled: boolean;
  premoveEnabled: boolean;
  isPublic: boolean;
}

export async function getUserFromToken(token: string): Promise<AuthenticatedUser | null> {
  const payload = await verifySessionToken(token);
  if (!payload) return null;
  const db = getDb();
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.role, u.email_verified, u.preferred_language, u.is_banned,
              p.username, p.display_name, p.avatar_url, p.board_theme, p.piece_set,
              p.sound_enabled, p.premove_enabled, p.is_public
       FROM users u
       JOIN profiles p ON p.user_id = u.id
       WHERE u.id = ?`
    )
    .get(payload.userId) as
    | {
        id: string;
        email: string;
        role: "user" | "moderator" | "admin";
        email_verified: number;
        preferred_language: Locale;
        is_banned: number;
        username: string;
        display_name: string;
        avatar_url: string;
        board_theme: string;
        piece_set: string;
        sound_enabled: number;
        premove_enabled: number;
        is_public: number;
      }
    | undefined;

  if (!row || row.is_banned === 1) return null;
  return {
    id: row.id,
    email: row.email,
    username: row.username,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
    role: row.role,
    emailVerified: row.email_verified === 1,
    preferredLanguage: row.preferred_language === "en" ? "en" : "tr",
    isBanned: row.is_banned === 1,
    boardTheme: row.board_theme,
    pieceSet: row.piece_set,
    soundEnabled: row.sound_enabled === 1,
    premoveEnabled: row.premove_enabled === 1,
    isPublic: row.is_public === 1,
  };
}

export function registerUserAccount(params: {
  email: string;
  username: string;
  displayName?: string;
  password?: string;
  googleId?: string;
  preferredLanguage?: Locale;
  emailVerified?: boolean;
}): { userId: string; verificationToken: string; username: string } {
  ensureSeeded();
  const db = getDb();
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanUsername = params.username.trim();
  const displayName = (params.displayName || cleanUsername).trim();

  const existingEmail = db
    .prepare("SELECT id FROM users WHERE LOWER(email) = ?")
    .get(cleanEmail);
  if (existingEmail) {
    throw new Error("EMAIL_EXISTS");
  }

  const existingUser = db
    .prepare("SELECT user_id FROM profiles WHERE LOWER(username) = LOWER(?)")
    .get(cleanUsername);
  if (existingUser) {
    throw new Error("USERNAME_EXISTS");
  }

  const userId = `usr_${crypto.randomUUID()}`;
  const verificationToken = generateSecureToken(24);
  const passwordHash = params.password ? hashPassword(params.password) : null;
  const lang = params.preferredLanguage === "en" ? "en" : "tr";

  db.exec("BEGIN");
  try {
    db.prepare(
      `INSERT INTO users (id, email, password_hash, role, email_verified, verification_token, google_id, preferred_language)
       VALUES (?, ?, ?, 'user', ?, ?, ?, ?)`
    ).run(
      userId,
      cleanEmail,
      passwordHash,
      params.emailVerified ? 1 : 0,
      params.emailVerified ? null : verificationToken,
      params.googleId ?? null,
      lang
    );

    db.prepare(
      `INSERT INTO profiles (user_id, username, display_name, avatar_url)
       VALUES (?, ?, ?, 'knight-violet')`
    ).run(userId, cleanUsername, displayName);

    const insertRating = db.prepare(
      `INSERT INTO ratings (user_id, category, rating, rd, volatility, peak_rating)
       VALUES (?, ?, 1200, 350.0, 0.06, 1200)`
    );
    for (const cat of ["bullet", "blitz", "rapid", "puzzle"]) {
      insertRating.run(userId, cat);
    }

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  return { userId, verificationToken, username: cleanUsername };
}

export async function authenticateWithPassword(emailOrUsername: string, password: string) {
  ensureSeeded();
  const db = getDb();
  const identifier = emailOrUsername.trim().toLowerCase();
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.password_hash, u.role, u.is_banned, u.ban_reason, p.username
       FROM users u
       JOIN profiles p ON p.user_id = u.id
       WHERE LOWER(u.email) = ? OR LOWER(p.username) = ?`
    )
    .get(identifier, identifier) as
    | {
        id: string;
        email: string;
        password_hash: string | null;
        role: "user" | "moderator" | "admin";
        is_banned: number;
        ban_reason: string | null;
        username: string;
      }
    | undefined;

  if (!row || !row.password_hash) return { error: "INVALID_CREDENTIALS" as const };
  if (row.is_banned === 1) return { error: "BANNED" as const, reason: row.ban_reason };
  if (!verifyPassword(password, row.password_hash)) {
    return { error: "INVALID_CREDENTIALS" as const };
  }

  const token = await signSessionToken({
    userId: row.id,
    role: row.role,
    username: row.username,
  });

  return { userId: row.id, username: row.username, role: row.role, token };
}
