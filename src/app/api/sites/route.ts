import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

function normalizeDomain(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/.*$/, "");
}

export async function GET(req: NextRequest) {
  const user = await requireUser(req);
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const sites = await db.site.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "asc" },
  });
  const now = Math.floor(Date.now() / 1000);
  const today0 = new Date();
  today0.setUTCHours(0, 0, 0, 0);
  const t0 = Math.floor(today0.getTime() / 1000);

  const withStats = await Promise.all(sites.map(async (s) => {
    const [today] = await db.$queryRawUnsafe<{ v: number }[]>(
      `SELECT COUNT(DISTINCT visitorId) AS v FROM Event WHERE siteId = ? AND ts >= ?`, s.id, t0
    );
    const [month] = await db.$queryRawUnsafe<{ v: number }[]>(
      `SELECT COUNT(DISTINCT visitorId) AS v FROM Event WHERE siteId = ? AND ts >= ?`, s.id, now - 30 * 86400
    );
    const [last] = await db.$queryRawUnsafe<{ ts: number }[]>(
      `SELECT ts FROM Event WHERE siteId = ? ORDER BY ts DESC LIMIT 1`, s.id
    );
    const goals = await db.goal.count({ where: { siteId: s.id } });
    return {
      id: s.id, domain: s.domain, name: s.name,
      visitorsToday: Number(today?.v) || 0,
      visitorsMonth: Number(month?.v) || 0,
      goals,
      lastEventAt: last ? Number(last.ts) : null,
      createdAt: s.createdAt,
    };
  }));
  return NextResponse.json({ sites: withStats });
}

export async function POST(req: NextRequest) {
  const user = await requireUser(req);
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const domain = normalizeDomain(String(body.domain ?? ""));
  const name = String(body.name ?? "").trim() || domain;
  if (!domain || !/^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/.test(domain)) {
    return NextResponse.json({ error: "Enter a valid domain, e.g. example.com" }, { status: 400 });
  }
  const exists = await db.site.findUnique({ where: { domain } });
  if (exists) return NextResponse.json({ error: "This site already exists" }, { status: 409 });
  const site = await db.site.create({ data: { domain, name, userId: user.id } });
  return NextResponse.json({ site });
}

export async function DELETE(req: NextRequest) {
  const user = await requireUser(req);
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  const site = await db.site.findFirst({ where: { id, userId: user.id } });
  if (!site) return NextResponse.json({ error: "Site not found" }, { status: 404 });
  await db.site.delete({ where: { id: site.id } });
  return NextResponse.json({ ok: true });
}
