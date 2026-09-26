import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { randomBytes } from "crypto";

export const dynamic = "force-dynamic";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

// ---------- user-agent parsing ----------
function parseUA(ua: string) {
  const s = ua ?? "";
  let browser = "Unknown";
  let os = "Unknown";
  let device = "Desktop";

  if (/iPad|Tablet|PlayBook|Silk/i.test(s) || (/Android/i.test(s) && !/Mobile/i.test(s))) device = "Tablet";
  else if (/Mobi|iPhone|iPod|Android|Windows Phone|BlackBerry/i.test(s)) device = "Mobile";

  if (/Edg\//i.test(s)) browser = "Edge";
  else if (/OPR\/|Opera/i.test(s)) browser = "Opera";
  else if (/SamsungBrowser/i.test(s)) browser = "Samsung Internet";
  else if (/Firefox|FxiOS/i.test(s)) browser = "Firefox";
  else if (/CriOS/i.test(s)) browser = "Chrome";
  else if (/Chrome/i.test(s)) browser = "Chrome";
  else if (/Safari/i.test(s)) browser = "Safari";
  else if (/MSIE|Trident/i.test(s)) browser = "Internet Explorer";

  if (/Windows NT/i.test(s)) os = "Windows";
  else if (/Android/i.test(s)) os = "Android";
  else if (/iPhone|iPad|iPod/i.test(s)) os = "iOS";
  else if (/Mac OS X|Macintosh/i.test(s)) os = "macOS";
  else if (/CrOS/i.test(s)) os = "Chrome OS";
  else if (/Linux/i.test(s)) os = "Linux";

  return { browser, os, device };
}

// ---------- referrer classification ----------
const SOURCE_MAP: Record<string, string> = {
  "google.com": "Google Search", "google.co.uk": "Google Search", "google.de": "Google Search",
  "bing.com": "Bing", "duckduckgo.com": "DuckDuckGo", "search.brave.com": "Brave Search",
  "ecosia.org": "Ecosia", "yahoo.com": "Yahoo", "baidu.com": "Baidu", "yandex.com": "Yandex",
  "twitter.com": "Twitter / X", "x.com": "Twitter / X", "t.co": "Twitter / X",
  "linkedin.com": "LinkedIn", "lnkd.in": "LinkedIn",
  "facebook.com": "Facebook", "instagram.com": "Instagram",
  "reddit.com": "Reddit", "old.reddit.com": "Reddit", "redd.it": "Reddit",
  "news.ycombinator.com": "Hacker News", "github.com": "GitHub",
  "youtube.com": "YouTube", "youtu.be": "YouTube", "producthunt.com": "Product Hunt",
  "dev.to": "DEV Community", "medium.com": "Medium", "stackoverflow.com": "Stack Overflow",
  "newsletters.example": "Newsletter",
};

function classifySource(host: string): string {
  if (!host) return "Direct / None";
  for (const key of Object.keys(SOURCE_MAP)) {
    if (host === key || host.endsWith("." + key)) return SOURCE_MAP[key];
  }
  return host;
}

// ---------- coarse geo (no cookies, no IP storage) ----------
const TZ_COUNTRY: Record<string, string> = {
  "Europe/Berlin": "DE", "Europe/Vienna": "AT", "Europe/Zurich": "CH", "Europe/Paris": "FR",
  "Europe/London": "GB", "Europe/Dublin": "IE", "Europe/Amsterdam": "NL", "Europe/Brussels": "BE",
  "Europe/Madrid": "ES", "Europe/Lisbon": "PT", "Europe/Rome": "IT", "Europe/Oslo": "NO",
  "Europe/Stockholm": "SE", "Europe/Copenhagen": "DK", "Europe/Helsinki": "FI", "Europe/Warsaw": "PL",
  "Europe/Prague": "CZ", "Europe/Budapest": "HU", "Europe/Athens": "GR", "Europe/Istanbul": "TR",
  "America/New_York": "US", "America/Chicago": "US", "America/Denver": "US", "America/Los_Angeles": "US",
  "America/Phoenix": "US", "America/Toronto": "CA", "America/Vancouver": "CA", "America/Mexico_City": "MX",
  "America/Sao_Paulo": "BR", "America/Buenos_Aires": "AR", "America/Bogota": "CO",
  "Asia/Tokyo": "JP", "Asia/Seoul": "KR", "Asia/Shanghai": "CN", "Asia/Hong_Kong": "HK",
  "Asia/Singapore": "SG", "Asia/Kolkata": "IN", "Asia/Karachi": "PK", "Asia/Dubai": "AE",
  "Australia/Sydney": "AU", "Australia/Melbourne": "AU", "Pacific/Auckland": "NZ",
  "Africa/Johannesburg": "ZA", "Africa/Lagos": "NG", "Africa/Cairo": "EG",
};

const LANG_COUNTRY: Record<string, string> = {
  en: "US", de: "DE", fr: "FR", es: "ES", it: "IT", pt: "PT", nl: "NL", sv: "SE",
  no: "NO", da: "DK", fi: "FI", pl: "PL", ja: "JP", ko: "KR", zh: "CN", tr: "TR",
};

function guessCountry(tz: string | undefined, acceptLanguage: string | null): string | null {
  if (tz && TZ_COUNTRY[tz]) return TZ_COUNTRY[tz];
  const lang = (acceptLanguage ?? "").split(",")[0]?.trim().toLowerCase() ?? "";
  const base = lang.split("-")[0];
  const region = lang.split("-")[1];
  if (region && /^[A-Za-z]{2}$/.test(region)) return region.toUpperCase();
  if (base && LANG_COUNTRY[base]) return LANG_COUNTRY[base];
  return null;
}

function id(prefix: string): string {
  return `${prefix}_${randomBytes(9).toString("hex")}`;
}

export async function POST(req: NextRequest) {
  try {
    const raw = await req.text();
    const body = JSON.parse(raw || "{}");
    const domain = String(body.d ?? "")
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/^www\./, "")
      .replace(/\/.*$/, "");
    if (!domain) return new NextResponse(null, { status: 204, headers: CORS });

    const site = await db.site.findUnique({ where: { domain } });
    if (!site) return new NextResponse(null, { status: 204, headers: CORS }); // silently ignore unknown sites

    const nowSec = Math.floor(Date.now() / 1000);
    const visitorId = String(body.id ?? "").slice(0, 64) || id("v");
    const sessionId = String(body.sid ?? "").slice(0, 64) || id("s");

    // page url: path only, utm params extracted
    let url = String(body.u ?? "/");
    if (!url.startsWith("/")) url = "/" + url;
    let utmSource: string | null = null, utmMedium: string | null = null, utmCampaign: string | null = null;
    const qIdx = url.indexOf("?");
    if (qIdx !== -1) {
      const q = new URLSearchParams(url.slice(qIdx + 1));
      utmSource = q.get("utm_source");
      utmMedium = q.get("utm_medium");
      utmCampaign = q.get("utm_campaign");
      url = url.slice(0, qIdx) || "/";
    }

    // referrer normalization
    let refHost = String(body.r ?? "").trim().toLowerCase();
    if (refHost) {
      refHost = refHost.replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
      if (refHost === domain || refHost.endsWith("." + domain)) refHost = "";
    }

    const { browser, os, device } = parseUA(req.headers.get("user-agent") ?? "");
    const country = guessCountry(body.tz, req.headers.get("accept-language"));

    // session continuity: same visitor within 30 minutes keeps the session
    let effectiveSid = sessionId;
    const [last] = await db.$queryRawUnsafe<{ sessionId: string; ts: number }[]>(
      `SELECT sessionId, ts FROM Event WHERE siteId = ? AND visitorId = ? ORDER BY ts DESC LIMIT 1`,
      site.id, visitorId
    );
    if (last && nowSec - Number(last.ts) < 1800) effectiveSid = last.sessionId;

    const name = String(body.n ?? "pageview").slice(0, 64) || "pageview";
    const screen = String(body.scr ?? "").slice(0, 12) || null;

    await db.event.create({
      data: {
        siteId: site.id, sessionId: effectiveSid, visitorId, name,
        url: name === "pageview" ? url : url,
        referrer: refHost || null,
        refSource: classifySource(refHost),
        utmSource, utmMedium, utmCampaign,
        country, city: null,
        browser, os, device, screen,
        ts: nowSec,
      },
    });

    return NextResponse.json({ ok: true, sid: effectiveSid }, { headers: CORS });
  } catch {
    return new NextResponse(null, { status: 204, headers: CORS });
  }
}
