import { randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { db } from "./db";

export const SESSION_COOKIE = "oa_session";
const SESSION_DAYS = 30;

// ---------- passwords (scrypt, no external deps) ----------

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

// ---------- sessions ----------

export async function createSession(userId: string): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400_000);
  await db.session.create({ data: { token, userId, expiresAt } });
  return { token, expiresAt };
}

export async function destroySession(token: string): Promise<void> {
  await db.session.deleteMany({ where: { token } });
}

export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
}

export async function getAuthUser(token: string | undefined | null): Promise<AuthUser | null> {
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { token },
    include: { user: true },
  });
  if (!session) return null;
  if (session.expiresAt.getTime() < Date.now()) {
    await db.session.delete({ where: { id: session.id } }).catch(() => null);
    return null;
  }
  return { id: session.user.id, email: session.user.email, name: session.user.name };
}

/** Extract the session token from an Authorization: Bearer header, if present. */
export function bearerToken(req: Request): string | null {
  const auth = req.headers.get("authorization") ?? "";
  return auth.match(/^Bearer\s+(.+)$/i)?.[1]?.trim() ?? null;
}

/** Resolve the signed-in user from a NextRequest (cookie or bearer token), or null. */
export async function requireUser(req: Request): Promise<AuthUser | null> {
  const cookie = req.headers.get("cookie") ?? "";
  const match = cookie.match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([^;]+)`));
  const cookieToken = match ? decodeURIComponent(match[1]) : null;
  // Cookie first (normal top-level browsing)…
  if (cookieToken) {
    const user = await getAuthUser(cookieToken);
    if (user) return user;
  }
  // …then bearer token (cookieless contexts, e.g. sandboxed preview iframes).
  const bearer = bearerToken(req);
  if (bearer) return getAuthUser(bearer);
  return null;
}

/** Find a site owned by the given user by id or domain. */
export async function findOwnedSite(userId: string, idOrDomain: string) {
  return db.site.findFirst({
    where: { userId, OR: [{ id: idOrDomain }, { domain: idOrDomain }] },
  });
}

// ---------- session cookie helpers ----------

export function sessionCookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  };
}

export function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}
