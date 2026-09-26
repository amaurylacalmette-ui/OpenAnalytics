import { NextRequest, NextResponse } from "next/server";
import { bearerToken, destroySession, SESSION_COOKIE } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const cookie = req.headers.get("cookie") ?? "";
  const match = cookie.match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([^;]+)`));
  if (match) await destroySession(decodeURIComponent(match[1])).catch(() => null);
  const bearer = bearerToken(req);
  if (bearer) await destroySession(bearer).catch(() => null);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  return res;
}
