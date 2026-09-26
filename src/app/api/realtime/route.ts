import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { buildCond, extractFilters, num } from "@/lib/stats";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const user = await requireUser(req);
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const siteParam = sp.get("site");
  if (!siteParam) return NextResponse.json({ error: "site required" }, { status: 400 });
  const site = await db.site.findFirst({
    where: { userId: user.id, OR: [{ id: siteParam }, { domain: siteParam }] },
  });
  if (!site) return NextResponse.json({ error: "site not found" }, { status: 404 });

  const now = Math.floor(Date.now() / 1000);
  const filters = extractFilters(sp);
  const last5 = buildCond(site.id, now - 300, now + 60, filters);
  const last30 = buildCond(site.id, now - 1800, now + 60, filters);

  const [visitorsRows, perMinRows, pagesRows, sourceRows, countryRows] = await Promise.all([
    db.$queryRawUnsafe<{ v: number }[]>(
      `SELECT COUNT(DISTINCT visitorId) AS v FROM Event WHERE ${last5.sql}`, ...last5.params
    ),
    db.$queryRawUnsafe<{ bk: number; visitors: number }[]>(
      `SELECT CAST(ts / 60 AS INTEGER) AS bk, COUNT(DISTINCT visitorId) AS visitors
       FROM Event WHERE ${last30.sql} GROUP BY bk ORDER BY bk`, ...last30.params
    ),
    db.$queryRawUnsafe<{ name: string | null; count: number }[]>(
      `SELECT url AS name, COUNT(*) AS count FROM Event WHERE ${last5.sql} AND name = 'pageview'
       GROUP BY url ORDER BY count DESC LIMIT 8`, ...last5.params
    ),
    db.$queryRawUnsafe<{ src: string; count: number }[]>(
      `SELECT COALESCE(refSource, 'Direct / None') AS src, COUNT(*) AS count
       FROM Event WHERE ${last5.sql}
       GROUP BY COALESCE(refSource, 'Direct / None') ORDER BY count DESC LIMIT 8`, ...last5.params
    ),
    db.$queryRawUnsafe<{ name: string | null; count: number }[]>(
      `SELECT country AS name, COUNT(*) AS count FROM Event WHERE ${last5.sql}
       GROUP BY country ORDER BY count DESC LIMIT 8`, ...last5.params
    ),
  ]);

  const perMinuteMap = new Map(perMinRows.map((r) => [Number(r.bk), num(r.visitors)]));
  const perMinute: { t: number; visitors: number }[] = [];
  for (let m = 29; m >= 0; m--) {
    const bucket = Math.floor((now - m * 60) / 60);
    perMinute.push({ t: bucket * 60, visitors: perMinuteMap.get(bucket) ?? 0 });
  }

  return NextResponse.json({
    currentVisitors: num(visitorsRows[0]?.v),
    perMinute,
    pages: pagesRows.filter((r) => r.name).map((r) => ({ name: r.name as string, count: num(r.count) })),
    sources: sourceRows.map((r) => ({ name: r.src ?? "Direct / None", count: num(r.count) })),
    countries: countryRows.filter((r) => r.name).map((r) => ({ name: r.name as string, count: num(r.count) })),
    ts: now,
  });
}
