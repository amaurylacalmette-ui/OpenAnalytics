// OpenAnalytics — shared client types & helpers

export interface Site {
  id: string;
  domain: string;
  name: string;
  visitorsToday?: number;
  visitorsMonth?: number;
  goals?: number;
  lastEventAt?: number | null;
  createdAt?: string;
}

export interface Kpi {
  value: number;
  change: number;
}

export interface Point {
  t: number;
  visitors: number;
  pageviews: number;
  events: number;
}

export interface BasicRow {
  name: string;
  visitors: number;
}

export interface PageRow {
  name: string;
  visitors: number;
  pageviews: number;
  bounceRate: number;
}

export interface EntryExitRow {
  name: string;
  visitors: number;
  visits: number;
}

export interface SourceRow {
  name: string;
  visitors: number;
  bounceRate: number;
  duration: number;
}

export interface EventRow {
  name: string;
  visitors: number;
  count: number;
}

export interface GoalRow {
  id: string;
  name: string;
  type: string;
  target: string;
  conversions: number;
  visitors: number;
  rate: number;
}

export interface Filters {
  page?: string;
  source?: string;
  referrer?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  country?: string;
  city?: string;
  browser?: string;
  os?: string;
  device?: string;
  screen?: string;
}

export type PeriodKey = "today" | "24h" | "7d" | "30d" | "month" | "12mo" | "custom";

export interface StatsResponse {
  site: { id: string; domain: string; name: string };
  period: { start: number; end: number; granularity: "hour" | "day" | "month" };
  filters: Filters;
  kpis: {
    visitors: Kpi;
    pageviews: Kpi;
    bounceRate: Kpi;
    visitDuration: Kpi;
    sessions: Kpi;
  };
  timeseries: Point[];
  breakdowns: {
    pages: PageRow[];
    entryPages: EntryExitRow[];
    exitPages: EntryExitRow[];
    sources: SourceRow[];
    utmSources: BasicRow[];
    utmMediums: BasicRow[];
    utmCampaigns: BasicRow[];
    countries: BasicRow[];
    cities: { name: string; country: string; visitors: number }[];
    browsers: BasicRow[];
    os: BasicRow[];
    devices: BasicRow[];
    screens: BasicRow[];
    events: EventRow[];
    goals: GoalRow[];
  };
}

export interface RealtimeResponse {
  currentVisitors: number;
  perMinute: { t: number; visitors: number }[];
  pages: { name: string; count: number }[];
  sources: { name: string; count: number }[];
  countries: { name: string; count: number }[];
  ts: number;
}

// ---------- formatting ----------

export function formatNumber(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1).replace(/\.0$/, "") + "M";
  if (n >= 10_000) return Math.round(n / 1000) + "k";
  if (n >= 1_000) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "k";
  return String(Math.round(n));
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (m < 60) return `${m}m ${String(r).padStart(2, "0")}s`;
  const h = Math.floor(m / 60);
  return `${h}h ${String(m % 60).padStart(2, "0")}m`;
}

export function formatBucketTime(t: number, granularity: string): string {
  const d = new Date(t * 1000);
  if (granularity === "hour") {
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
  }
  if (granularity === "month") {
    return d.toLocaleDateString([], { month: "short", year: "2-digit" });
  }
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

export function formatFullDate(t: number): string {
  return new Date(t * 1000).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
}

export function countryFlag(code: string): string {
  if (!/^[A-Z]{2}$/.test(code)) return "\u{1F30D}";
  return String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

export const COUNTRY_NAMES: Record<string, string> = {
  US: "United States", DE: "Germany", GB: "United Kingdom", FR: "France", CA: "Canada",
  NL: "Netherlands", IN: "India", AU: "Australia", BR: "Brazil", JP: "Japan", SE: "Sweden",
  CH: "Switzerland", ES: "Spain", IT: "Italy", PL: "Poland", AT: "Austria", DK: "Denmark",
  NO: "Norway", FI: "Finland", BE: "Belgium", IE: "Ireland", PT: "Portugal", KR: "South Korea",
  SG: "Singapore", CN: "China", MX: "Mexico", AR: "Argentina", CO: "Colombia", TR: "Turkey",
  CZ: "Czechia", HU: "Hungary", GR: "Greece", NZ: "NZ", ZA: "South Africa", NG: "Nigeria",
  EG: "Egypt", AE: "UAE", PK: "Pakistan", HK: "Hong Kong", ZZ: "Unknown",
};

export const PERIODS: { key: PeriodKey; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "24h", label: "24h" },
  { key: "7d", label: "7d" },
  { key: "30d", label: "30d" },
  { key: "month", label: "Month" },
  { key: "12mo", label: "12mo" },
];

export const FILTER_LABELS: Record<string, string> = {
  page: "Page",
  source: "Source",
  referrer: "Referrer",
  utmSource: "UTM source",
  utmMedium: "UTM medium",
  utmCampaign: "UTM campaign",
  country: "Country",
  city: "City",
  browser: "Browser",
  os: "OS",
  device: "Device",
  screen: "Screen",
};

// ---------- session token (bearer fallback when cookies are unavailable) ----------

const TOKEN_KEY = "oa_token";

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // storage unavailable (private mode etc.) — cookie auth still applies
  }
}

export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const res = await fetch(url, { ...init, headers });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as { error?: string }).error || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

/** Tracking snippet pointing at the host this instance is served from. */
export function snippetFor(domain: string): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "https://your-analytics-host";
  return `<script async defer src="${origin}/oana.js" data-domain="${domain}"></script>`;
}

/** Fire a real test pageview through the public ingest endpoint. */
export function sendTestVisit(domain: string): void {
  try {
    const vid = "v_test_" + Math.random().toString(36).slice(2);
    fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      keepalive: true,
      body: JSON.stringify({
        n: "pageview",
        d: domain,
        u: "/?oana-test=1",
        r: "",
        id: vid,
        sid: vid.replace("v_", "s_"),
        tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
        scr: window.screen ? `${window.screen.width}x${window.screen.height}` : "",
      }),
    }).catch(() => null);
  } catch {
    // best effort
  }
}

/** Human-readable "time since" for a unix-seconds timestamp. */
export function timeAgo(ts: number | null | undefined): string {
  if (!ts) return "never";
  const s = Math.max(0, Math.floor(Date.now() / 1000) - ts);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}
