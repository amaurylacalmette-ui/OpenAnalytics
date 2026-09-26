import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { buildCond, extractFilters, resolvePeriod, type Granularity } from "@/lib/stats";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

function bucketExpr(g: Granularity): string {
  if (g === "hour") return "CAST(ts / 3600 AS INTEGER)";
  if (g === "day") return "date(ts, 'unixepoch')";
  return "strftime('%Y-%m', ts, 'unixepoch')";
}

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

  const period = resolvePeriod(sp.get("period") ?? "30d", sp.get("from") ?? undefined, sp.get("to") ?? undefined);
  const filters = extractFilters(sp);
  const cond = buildCond(site.id, period.start, period.end, filters, { pageviewOnly: true });

  const rows = await db.$queryRawUnsafe<{ bk: string | number; visitors: number; pageviews: number }[]>(
    `SELECT ${bucketExpr(period.granularity)} AS bk,
            COUNT(DISTINCT visitorId) AS visitors,
            SUM(CASE WHEN name = 'pageview' THEN 1 ELSE 0 END) AS pageviews
     FROM Event WHERE ${cond.sql}
     GROUP BY bk ORDER BY bk`, ...cond.params
  );

  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const lines = ["bucket,visitors,pageviews"];
  for (const r of rows) {
    lines.push(`${esc(String(r.bk))},${Number(r.visitors) || 0},${Number(r.pageviews) || 0}`);
  }

  return new NextResponse(lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${site.domain}-${sp.get("period") ?? "30d"}-stats.csv"`,
    },
  });
}
