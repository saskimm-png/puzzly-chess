import { cookies } from "next/headers";
import { ensureSeeded } from "@/lib/db/seed";
import { SESSION_COOKIE_NAME } from "@/lib/auth/security";
import { getUserFromToken, type AuthenticatedUser } from "./auth-core";

export * from "./auth-core";

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  ensureSeeded();
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return getUserFromToken(token);
}
