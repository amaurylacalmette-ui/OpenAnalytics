import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  buildCond, extractFilters, resolvePeriod, pctChange, num,
  type Filters, type Granularity,
} from "@/lib/stats";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

function bucketExpr(g: Granularity): string {
  if (g === "hour") return "CAST(ts / 3600 AS INTEGER)";
  if (g === "day") return "date(ts, 'unixepoch')";
  return "strftime('%Y-%m', ts, 'unixepoch')";
}

function bucketToEpoch(bk: unknown, g: Granularity): number {
  if (g === "hour") return Number(bk) * 3600;
  if (g === "day") return Math.floor(new Date(`${bk}T00:00:00Z`).getTime() / 1000);
  return Math.floor(new Date(`${bk}-01T00:00:00Z`).getTime() / 1000);
}

interface GenericRow { name: string; visitors: number; pageviews?: number; count?: number }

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

  const period = resolvePeriod(sp.get("period") ?? "7d", sp.get("from") ?? undefined, sp.get("to") ?? undefined);
  const filters = extractFilters(sp);
  const g = period.granularity;

  // Two base conditions: pageview-only (traffic metrics) and all events (custom events + goals)
  const pv = buildCond(site.id, period.start, period.end, filters, { pageviewOnly: true });
  const all = buildCond(site.id, period.start, period.end, filters);
  const pvPrev = buildCond(site.id, period.prevStart, period.prevEnd, filters, { pageviewOnly: true });

  // ---------- KPIs ----------
  const kpiTotals = async (cond: { sql: string; params: (string | number)[] }) => {
    const rows = await db.$queryRawUnsafe<{ visitors: number; pageviews: number }[]>(
      `SELECT COUNT(DISTINCT visitorId) AS visitors,
              SUM(CASE WHEN name = 'pageview' THEN 1 ELSE 0 END) AS pageviews
       FROM Event WHERE ${cond.sql}`, ...cond.params
    );
    const r = rows[0];
    return { visitors: num(r?.visitors), pageviews: num(r?.pageviews) };
  };

  const kpiSessions = async (cond: { sql: string; params: (string | number)[] }) => {
    const rows = await db.$queryRawUnsafe<{ sessions: number; bounces: number; duration: number }[]>(
      `SELECT COUNT(*) AS sessions,
              SUM(CASE WHEN pv = 1 THEN 1 ELSE 0 END) AS bounces,
              AVG(dur) AS duration
       FROM (SELECT sessionId, COUNT(*) AS pv, MAX(ts) - MIN(ts) AS dur
             FROM Event WHERE ${cond.sql} GROUP BY sessionId)`, ...cond.params
    );
    const r = rows[0];
    return { sessions: num(r?.sessions), bounces: num(r?.bounces), duration: num(r?.duration) };
  };

  const [totCur, totPrev, sesCur, sesPrev] = await Promise.all([
    kpiTotals(pv), kpiTotals(pvPrev), kpiSessions(pv), kpiSessions(pvPrev),
  ]);

  const bounceCur = totCur.visitors ? Math.round((sesCur.bounces / sesCur.sessions) * 1000) / 10 : 0;
  const bouncePrev = totPrev.visitors ? Math.round((sesPrev.bounces / sesPrev.sessions) * 1000) / 10 : 0;
  const durCur = Math.round(sesCur.duration);
  const durPrev = Math.round(sesPrev.duration);

  // ---------- Timeseries ----------
  // Uses the all-events condition; the CASE expressions scope visitors/pageviews to pageviews
  // while `events` counts custom events (a pageview-only WHERE would make that count always 0).
  const tsRows = await db.$queryRawUnsafe<{ bk: string | number; visitors: number; pageviews: number; events: number }[]>(
    `SELECT ${bucketExpr(g)} AS bk,
            COUNT(DISTINCT CASE WHEN name = 'pageview' THEN visitorId END) AS visitors,
            SUM(CASE WHEN name = 'pageview' THEN 1 ELSE 0 END) AS pageviews,
            SUM(CASE WHEN name != 'pageview' THEN 1 ELSE 0 END) AS events
     FROM Event WHERE ${all.sql}
     GROUP BY bk ORDER BY bk`, ...all.params
  );
  const timeseries = tsRows.map((r) => ({
    t: bucketToEpoch(r.bk, g),
    visitors: num(r.visitors),
    pageviews: num(r.pageviews),
    events: num(r.events),
  }));

  // ---------- Pages (with bounce rate) ----------
  // NOTE: queries that embed the same condition twice need the params twice
  const dup = <T,>(arr: T[], n: number): T[] => Array.from({ length: n }, () => arr).flat();
  const pagesRows = await db.$queryRawUnsafe<{ name: string; visitors: number; pageviews: number; visits: number; bounces: number }[]>(
    `WITH sc AS (SELECT sessionId, COUNT(*) AS c FROM Event WHERE ${pv.sql} GROUP BY sessionId)
     SELECT e.url AS name,
            COUNT(DISTINCT e.visitorId) AS visitors,
            COUNT(*) AS pageviews,
            COUNT(DISTINCT e.sessionId) AS visits,
            SUM(CASE WHEN sc.c = 1 THEN 1 ELSE 0 END) AS bounces
     FROM Event e JOIN sc ON e.sessionId = sc.sessionId
     WHERE ${pv.sql}
     GROUP BY e.url ORDER BY pageviews DESC LIMIT 10`, ...dup(pv.params, 2)
  );

  // ---------- Entry / Exit pages ----------
  const entryRows = await db.$queryRawUnsafe<{ name: string; visits: number; visitors: number }[]>(
    `WITH f AS (SELECT sessionId, MIN(ts) AS mts FROM Event WHERE ${pv.sql} GROUP BY sessionId)
     SELECT e.url AS name, COUNT(*) AS visits, COUNT(DISTINCT e.visitorId) AS visitors
     FROM Event e JOIN f ON e.sessionId = f.sessionId AND e.ts = f.mts
     WHERE ${pv.sql}
     GROUP BY e.url ORDER BY visits DESC LIMIT 10`, ...dup(pv.params, 2)
  );
  const exitRows = await db.$queryRawUnsafe<{ name: string; visits: number; visitors: number }[]>(
    `WITH l AS (SELECT sessionId, MAX(ts) AS mts FROM Event WHERE ${pv.sql} GROUP BY sessionId)
     SELECT e.url AS name, COUNT(*) AS visits, COUNT(DISTINCT e.visitorId) AS visitors
     FROM Event e JOIN l ON e.sessionId = l.sessionId AND e.ts = l.mts
     WHERE ${pv.sql}
     GROUP BY e.url ORDER BY visits DESC LIMIT 10`, ...dup(pv.params, 2)
  );

  // ---------- Sources ----------
  const sourceRows = await db.$queryRawUnsafe<{ src: string; visits: number; bounces: number; duration: number }[]>(
    `WITH sc AS (SELECT sessionId, COUNT(*) AS c, MAX(ts) - MIN(ts) AS dur FROM Event WHERE ${pv.sql} GROUP BY sessionId),
            f AS (SELECT sessionId, MIN(ts) AS mts FROM Event WHERE ${pv.sql} GROUP BY sessionId)
     SELECT COALESCE(e.refSource, 'Direct / None') AS src,
            COUNT(*) AS visits,
            SUM(CASE WHEN sc.c = 1 THEN 1 ELSE 0 END) AS bounces,
            AVG(sc.dur) AS duration
     FROM Event e JOIN f ON e.sessionId = f.sessionId AND e.ts = f.mts JOIN sc ON sc.sessionId = e.sessionId
     WHERE ${pv.sql}
     GROUP BY COALESCE(e.refSource, 'Direct / None') ORDER BY visits DESC LIMIT 9`, ...dup(pv.params, 3)
  );
  const sourceVisitors = await db.$queryRawUnsafe<{ src: string; visitors: number }[]>(
    `SELECT COALESCE(refSource, 'Direct / None') AS src, COUNT(DISTINCT visitorId) AS visitors
     FROM Event WHERE ${pv.sql} GROUP BY COALESCE(refSource, 'Direct / None') ORDER BY visitors DESC LIMIT 9`, ...pv.params
  );
  const visByName = new Map(sourceVisitors.map((r) => [r.src, num(r.visitors)]));
  const sources = sourceRows.map((r) => ({
    name: r.src,
    visitors: visByName.get(r.src) ?? 0,
    bounceRate: num(r.visits) ? Math.round((num(r.bounces) / num(r.visits)) * 1000) / 10 : 0,
    duration: Math.round(num(r.duration)),
  }));

  // ---------- UTM ----------
  const utm = async (col: "utmSource" | "utmMedium" | "utmCampaign", key: "utmSource" | "utmMedium" | "utmCampaign") => {
    const cond = buildCond(site.id, period.start, period.end, filters, { exclude: [key] });
    const rows = await db.$queryRawUnsafe<{ src: string; visitors: number }[]>(
      `SELECT COALESCE(${col}, '(none)') AS src, COUNT(DISTINCT visitorId) AS visitors
       FROM Event WHERE ${cond.sql} GROUP BY COALESCE(${col}, '(none)') ORDER BY visitors DESC LIMIT 9`, ...cond.params
    );
    return rows.map((r) => ({ name: r.src, visitors: num(r.visitors) }));
  };
  const [utmSources, utmMediums, utmCampaigns] = await Promise.all([
    utm("utmSource", "utmSource"), utm("utmMedium", "utmMedium"), utm("utmCampaign", "utmCampaign"),
  ]);

  // ---------- Geo ----------
  const geoCond = buildCond(site.id, period.start, period.end, filters, { exclude: ["country", "city"] });
  const countries = await db.$queryRawUnsafe<{ cname: string; visitors: number }[]>(
    `SELECT COALESCE(country, 'ZZ') AS cname, COUNT(DISTINCT visitorId) AS visitors
     FROM Event WHERE ${geoCond.sql} GROUP BY COALESCE(country, 'ZZ') ORDER BY visitors DESC LIMIT 12`, ...geoCond.params
  );
  const cities = await db.$queryRawUnsafe<{ cname: string; ccode: string | null; visitors: number }[]>(
    `SELECT COALESCE(city, 'Unknown') AS cname, country AS ccode, COUNT(DISTINCT visitorId) AS visitors
     FROM Event WHERE ${geoCond.sql} GROUP BY COALESCE(city, 'Unknown'), country ORDER BY visitors DESC LIMIT 12`, ...geoCond.params
  );

  // ---------- Technology ----------
  const tech = async (col: "browser" | "os" | "device" | "screen", key: "browser" | "os" | "device" | "screen") => {
    const cond = buildCond(site.id, period.start, period.end, filters, { exclude: [key] });
    const rows = await db.$queryRawUnsafe<{ tname: string; visitors: number }[]>(
      `SELECT COALESCE(${col}, 'Unknown') AS tname, COUNT(DISTINCT visitorId) AS visitors
       FROM Event WHERE ${cond.sql} GROUP BY COALESCE(${col}, 'Unknown') ORDER BY visitors DESC LIMIT 12`, ...cond.params
    );
    return rows.map((r) => ({ name: r.tname, visitors: num(r.visitors) }));
  };
  const [browsers, os, devices, screens] = await Promise.all([
    tech("browser", "browser"), tech("os", "os"), tech("device", "device"), tech("screen", "screen"),
  ]);

  // ---------- Custom events ----------
  const evRows = await db.$queryRawUnsafe<{ name: string; visitors: number; count: number }[]>(
    `SELECT name, COUNT(DISTINCT visitorId) AS visitors, COUNT(*) AS count
     FROM Event WHERE ${all.sql} AND name != 'pageview'
     GROUP BY name ORDER BY count DESC LIMIT 10`, ...all.params
  );

  // ---------- Goals ----------
  const goalList = await db.goal.findMany({ where: { siteId: site.id } });
  const goals = await Promise.all(goalList.map(async (goal) => {
    const extra = goal.type === "event"
      ? { sql: " AND name = ?", params: [goal.target] as (string | number)[] }
      : { sql: " AND (url = ? OR url LIKE ?)", params: [goal.target, goal.target + "/%"] as (string | number)[] };
    const rows = await db.$queryRawUnsafe<{ count: number; visitors: number }[]>(
      `SELECT COUNT(*) AS count, COUNT(DISTINCT visitorId) AS visitors
       FROM Event WHERE ${all.sql}${extra.sql}`, ...all.params, ...extra.params
    );
    const visitors = num(rows[0]?.visitors);
    return {
      id: goal.id, name: goal.name, type: goal.type, target: goal.target,
      conversions: num(rows[0]?.count), visitors,
      rate: totCur.visitors ? Math.round((visitors / totCur.visitors) * 1000) / 10 : 0,
    };
  }));

  return NextResponse.json({
    site: { id: site.id, domain: site.domain, name: site.name },
    period: { start: period.start, end: period.end, granularity: g },
    filters,
    kpis: {
      visitors: { value: totCur.visitors, change: pctChange(totCur.visitors, totPrev.visitors) },
      pageviews: { value: totCur.pageviews, change: pctChange(totCur.pageviews, totPrev.pageviews) },
      bounceRate: { value: bounceCur, change: pctChange(bounceCur, bouncePrev) },
      visitDuration: { value: durCur, change: pctChange(durCur, durPrev) },
      sessions: { value: sesCur.sessions, change: pctChange(sesCur.sessions, sesPrev.sessions) },
    },
    timeseries,
    breakdowns: {
      pages: pagesRows.map((r) => ({
        name: r.name, visitors: num(r.visitors), pageviews: num(r.pageviews),
        bounceRate: num(r.visits) ? Math.round((num(r.bounces) / num(r.visits)) * 1000) / 10 : 0,
      })),
      entryPages: entryRows.map((r) => ({ name: r.name, visitors: num(r.visitors), visits: num(r.visits) })),
      exitPages: exitRows.map((r) => ({ name: r.name, visitors: num(r.visitors), visits: num(r.visits) })),
      sources,
      utmSources, utmMediums, utmCampaigns,
      countries: countries.map((r) => ({ name: r.cname, visitors: num(r.visitors) })),
      cities: cities.map((r) => ({ name: r.cname, country: r.ccode ?? "", visitors: num(r.visitors) })),
      browsers, os, devices, screens,
      events: evRows.map((r) => ({ name: r.name, visitors: num(r.visitors), count: num(r.count) })),
      goals,
    },
  });
}
