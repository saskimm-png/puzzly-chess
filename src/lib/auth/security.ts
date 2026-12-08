import crypto from "node:crypto";
import { SignJWT, jwtVerify } from "jose";

const DEFAULT_DEV_SECRET = "puzzly-chess-local-dev-secret-change-in-production-2026";

function getSecretKey(): Uint8Array {
  const raw = process.env.AUTH_SECRET;
  if (!raw && process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET environment variable must be set in production.");
  }
  return new TextEncoder().encode(raw || DEFAULT_DEV_SECRET);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export interface SessionPayload {
  userId: string;
  role: "user" | "moderator" | "admin";
  username: string;
}

export const SESSION_COOKIE_NAME = "puzzly_session";

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("14d")
    .sign(getSecretKey());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (
      typeof payload.userId === "string" &&
      typeof payload.username === "string" &&
      (payload.role === "user" || payload.role === "moderator" || payload.role === "admin")
    ) {
      return {
        userId: payload.userId,
        username: payload.username,
        role: payload.role,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function generateSecureToken(bytes = 24): string {
  return crypto.randomBytes(bytes).toString("hex");
}

export function generateRoomPin(): string {
  const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  let pin = "";
  const buf = crypto.randomBytes(6);
  for (let i = 0; i < 6; i++) {
    pin += chars[buf[i] % chars.length];
  }
  return pin;
}

// Sliding-window in-memory rate limiter
const rateBuckets = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const arr = (rateBuckets.get(key) ?? []).filter((t) => t > cutoff);
  if (arr.length >= maxRequests) {
    const oldest = arr[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    rateBuckets.set(key, arr);
    return { allowed: false, remaining: 0, retryAfterSec };
  }
  arr.push(now);
  rateBuckets.set(key, arr);
  return { allowed: true, remaining: maxRequests - arr.length, retryAfterSec: 0 };
}
