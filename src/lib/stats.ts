// OpenAnalytics — shared stats helpers: period resolution + SQL condition builder

export const DAY = 86400;

export type Granularity = "hour" | "day" | "month";

export interface ResolvedPeriod {
  start: number; // epoch seconds (inclusive)
  end: number;   // epoch seconds (exclusive)
  prevStart: number;
  prevEnd: number;
  granularity: Granularity;
}

const utcMidnight = (d: Date) => {
  const x = new Date(d);
  x.setUTCHours(0, 0, 0, 0);
  return Math.floor(x.getTime() / 1000);
};

function firstOfMonth(d: Date, monthsBack = 0): number {
  const x = new Date(d);
  x.setUTCDate(1);
  x.setUTCMonth(x.getUTCMonth() - monthsBack);
  x.setUTCHours(0, 0, 0, 0);
  return Math.floor(x.getTime() / 1000);
}

export function resolvePeriod(
  period: string,
  from?: string,
  to?: string
): ResolvedPeriod {
  const now = Math.floor(Date.now() / 1000);
  const today0 = utcMidnight(new Date());

  switch (period) {
    case "today": {
      const dur = now - today0;
      return { start: today0, end: now + 1, prevStart: today0 - DAY, prevEnd: today0 - DAY + dur + 1, granularity: "hour" };
    }
    case "24h":
      return { start: now - DAY, end: now + 1, prevStart: now - 2 * DAY, prevEnd: now - DAY + 1, granularity: "hour" };
    case "7d":
      return { start: today0 - 6 * DAY, end: now + 1, prevStart: today0 - 13 * DAY, prevEnd: today0 - 6 * DAY + 1, granularity: "day" };
    case "30d":
      return { start: today0 - 29 * DAY, end: now + 1, prevStart: today0 - 59 * DAY, prevEnd: today0 - 29 * DAY + 1, granularity: "day" };
    case "month": {
      const m0 = firstOfMonth(new Date());
      const prevM0 = firstOfMonth(new Date(), 1);
      return { start: m0, end: now + 1, prevStart: prevM0, prevEnd: m0 + 1, granularity: "day" };
    }
    case "12mo": {
      const m0 = firstOfMonth(new Date(), 11);
      const prevM0 = firstOfMonth(new Date(), 23);
      return { start: m0, end: now + 1, prevStart: prevM0, prevEnd: m0 + 1, granularity: "month" };
    }
    case "custom": {
      const parse = (s?: string) => {
        if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
        const t = Math.floor(new Date(s + "T00:00:00Z").getTime() / 1000);
        return Number.isFinite(t) ? t : null;
      };
      const f = parse(from);
      const t0 = parse(to);
      if (f === null || t0 === null || t0 < f) {
        // fall back to 30d
        return { start: today0 - 29 * DAY, end: now + 1, prevStart: today0 - 59 * DAY, prevEnd: today0 - 29 * DAY + 1, granularity: "day" };
      }
      const end = t0 + DAY;
      const span = end - f;
      const granularity: Granularity = span <= 3 * DAY ? "hour" : span <= 200 * DAY ? "day" : "month";
      return { start: f, end, prevStart: f - span, prevEnd: f, granularity };
    }
    default:
      return { start: today0 - 6 * DAY, end: now + 1, prevStart: today0 - 13 * DAY, prevEnd: today0 - 6 * DAY + 1, granularity: "day" };
  }
}

// ---------- filters ----------

export const FILTER_KEYS = [
  "page", "source", "referrer", "utmSource", "utmMedium", "utmCampaign",
  "country", "city", "browser", "os", "device", "screen",
] as const;

export type FilterKey = (typeof FILTER_KEYS)[number];
export type Filters = Partial<Record<FilterKey, string>>;

const FILTER_COLUMN: Record<FilterKey, string> = {
  page: "url",
  source: "refSource",
  referrer: "referrer",
  utmSource: "utmSource",
  utmMedium: "utmMedium",
  utmCampaign: "utmCampaign",
  country: "country",
  city: "city",
  browser: "browser",
  os: "os",
  device: "device",
  screen: "screen",
};

export function extractFilters(sp: URLSearchParams): Filters {
  const f: Filters = {};
  for (const k of FILTER_KEYS) {
    const v = sp.get(k);
    if (v) f[k] = v;
  }
  return f;
}

export interface Cond {
  sql: string; // starts with "AND ..." or empty — append after "WHERE 1=1"
  params: (string | number)[];
}

/** Base condition over Event for a site/period/filters. */
export function buildCond(
  siteId: string,
  start: number,
  end: number,
  filters: Filters,
  opts?: { exclude?: FilterKey[]; pageviewOnly?: boolean }
): Cond {
  const parts: string[] = ["siteId = ?", "ts >= ?", "ts < ?"];
  const params: (string | number)[] = [siteId, start, end];
  if (opts?.pageviewOnly) parts.push("name = 'pageview'");
  const exclude = new Set(opts?.exclude ?? []);
  for (const k of FILTER_KEYS) {
    if (k in exclude) continue;
    const v = filters[k];
    if (v !== undefined) {
      parts.push(`${FILTER_COLUMN[k]} = ?`);
      params.push(v);
    }
  }
  return { sql: parts.join(" AND "), params };
}

export function pctChange(cur: number, prev: number): number {
  if (!prev) return cur > 0 ? 100 : 0;
  return Math.round(((cur - prev) / prev) * 1000) / 10;
}

export const num = (v: unknown): number => (typeof v === "number" ? v : Number(v) || 0);
