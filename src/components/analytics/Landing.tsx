"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Activity, ArrowRight, BarChart3, Check, Cookie, FileDown, Gauge,
  Layers, Menu, MousePointerClick, Radio, ShieldCheck, X, Zap,
} from "lucide-react";

const FEATURES = [
  {
    icon: Gauge,
    title: "The metrics that matter",
    text: "Visitors, pageviews, bounce rate and visit duration — on one screen, without a analytics degree.",
  },
  {
    icon: Radio,
    title: "Realtime view",
    text: "See who is on your site right now, which pages they read and where they came from, refreshed every few seconds.",
  },
  {
    icon: Zap,
    title: "Sources, campaigns, UTM",
    text: "Search, social, newsletters, paid campaigns — every traffic source broken down with bounce rate and duration per source.",
  },
  {
    icon: MousePointerClick,
    title: "Goals & custom events",
    text: "Track signups, demo bookings and button clicks with one line of code or a data attribute. Conversions land in your dashboard instantly.",
  },
  {
    icon: Cookie,
    title: "Cookieless by design",
    text: "No cookies, no consent banner for basic analytics, no personal data resale. GDPR-friendly out of the box.",
  },
  {
    icon: Layers,
    title: "Unlimited websites",
    text: "Run all your projects from one account. Each site gets its own dashboard, goals and a one-line snippet.",
  },
  {
    icon: FileDown,
    title: "CSV export & clean API",
    text: "Your data is yours — pull it out anytime as CSV or query the stats API directly. No lock-in, no waiting on support tickets.",
  },
  {
    icon: Activity,
    title: "Click-to-filter dashboards",
    text: "Click any country, source, page or browser to filter the entire dashboard instantly. Answers come from two clicks, not twenty.",
  },
];

const COMPARISON: { label: string; oa: string; ga: string }[] = [
  { label: "Time to first insight", oa: "2 minutes", ga: "Hours of configuration" },
  { label: "Dashboard complexity", oa: "One clear page", ga: "Menus on menus" },
  { label: "Cookies required", oa: "None", ga: "Yes, plus consent banner" },
  { label: "Page weight added", oa: "~1 KB script", ga: "~100+ KB tag bundle" },
  { label: "Data ownership", oa: "Simple export anytime", ga: "Locked in Google's model" },
  { label: "Sampling on large sites", oa: "Never", ga: "Common in standard reports" },
];

const FACTS = [
  ["~1 KB", "tracking script"],
  ["0", "cookies or personal data"],
  ["Unlimited", "websites & goals"],
  ["CSV + API", "your data, your rules"],
];

const BARS = [38, 52, 44, 61, 55, 70, 64, 78, 72, 85, 80, 92];

function MiniDashboard() {
  return (
    <div className="relative mx-auto w-full max-w-lg">
      <div className="absolute -inset-6 -z-10 rounded-3xl bg-emerald-500/10 blur-2xl" aria-hidden />
      <div className="rounded-2xl border bg-card p-4 shadow-xl shadow-black/5">
        <div className="mb-3 flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-red-400/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-yellow-400/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
          <span className="ml-2 text-xs text-muted-foreground">yourdomain.com · dashboard</span>
          <span className="ml-auto flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" /> LIVE
          </span>
        </div>
        <div className="grid grid-cols-4 gap-2 text-center">
          {[
            ["Visitors", "12.8k"], ["Pageviews", "31.2k"],
            ["Bounce", "42%"], ["Duration", "3m 41s"],
          ].map(([l, v]) => (
            <div key={l} className="rounded-lg border p-2">
              <div className="text-[10px] text-muted-foreground">{l}</div>
              <div className="text-sm font-semibold tabular-nums">{v}</div>
            </div>
          ))}
        </div>
        <div className="mt-3 rounded-lg border p-3">
          <div className="flex h-24 items-end gap-1">
            {BARS.map((h, i) => (
              <div key={i} className="flex-1 rounded-t-sm bg-emerald-500/80" style={{ height: `${h}%` }} />
            ))}
          </div>
          <div className="mt-1.5 flex justify-between text-[9px] text-muted-foreground">
            <span>Mon</span><span>Wed</span><span>Fri</span><span>Sun</span>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 text-left">
          {[
            ["google.com", "3,214"], ["Direct", "2,847"],
            ["/", "5,102"], ["/pricing", "1,984"],
          ].map(([l, v]) => (
            <div key={l} className="flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-[11px]">
              <span className="truncate text-muted-foreground">{l}</span>
              <span className="font-medium tabular-nums">{v}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Landing({
  onSignIn,
  onGetStarted,
}: {
  onSignIn: () => void;
  onGetStarted: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [zipAvailable, setZipAvailable] = useState(false);

  // Some deployments serve the source archive via /api/download-source (e.g. live previews);
  // link to it only when it actually exists.
  useEffect(() => {
    fetch("/api/download-source", { method: "HEAD" })
      .then((r) => setZipAvailable(r.ok))
      .catch(() => setZipAvailable(false));
  }, []);

  return (
    <div className="min-h-screen bg-background">
      {/* Nav */}
      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <a href="#" className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <BarChart3 className="h-4 w-4" />
            </span>
            OpenAnalytics
          </a>
          <nav className="hidden items-center gap-6 text-sm text-muted-foreground md:flex" aria-label="Main">
            <a href="#features" className="hover:text-foreground">Features</a>
            <a href="#compare" className="hover:text-foreground">Compare</a>
            <a href="#how" className="hover:text-foreground">How it works</a>
          </nav>
          <div className="hidden items-center gap-2 md:flex">
            <Button variant="ghost" size="sm" onClick={onSignIn}>Sign in</Button>
            <Button size="sm" onClick={onGetStarted}>
              Get started <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
            </Button>
          </div>
          <button
            className="rounded-md p-2 md:hidden"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Toggle menu"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
        {menuOpen && (
          <div className="border-t px-4 py-3 md:hidden">
            <div className="flex flex-col gap-2 text-sm">
              <a href="#features" onClick={() => setMenuOpen(false)}>Features</a>
              <a href="#compare" onClick={() => setMenuOpen(false)}>Compare</a>
              <a href="#how" onClick={() => setMenuOpen(false)}>How it works</a>
              <div className="mt-2 flex gap-2">
                <Button variant="outline" size="sm" className="flex-1" onClick={onSignIn}>Sign in</Button>
                <Button size="sm" className="flex-1" onClick={onGetStarted}>Get started</Button>
              </div>
            </div>
          </div>
        )}
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-14 sm:px-6 lg:grid-cols-2 lg:pt-20">
          <div>
            <div className="mb-5 inline-flex items-center gap-1.5 rounded-full border bg-muted/50 px-3 py-1 text-xs text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              Cookieless · GDPR-friendly · No consent banner needed
            </div>
            <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
              Web analytics without
              <span className="text-emerald-600"> the surveillance</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted-foreground">
              OpenAnalytics gives you the numbers you actually need — visitors, traffic sources,
              conversions — in a fast dashboard that loads in seconds and respects every visitor.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button size="lg" onClick={onGetStarted}>
                Start measuring <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
              <Button size="lg" variant="outline" onClick={onSignIn}>Sign in</Button>
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              Setup takes one line of code.
            </p>
          </div>
          <MiniDashboard />
        </section>

        {/* Facts strip */}
        <section className="border-y bg-muted/30">
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-4 py-8 text-center sm:px-6 md:grid-cols-4">
            {FACTS.map(([v, l]) => (
              <div key={l}>
                <div className="text-2xl font-semibold tabular-nums tracking-tight">{v}</div>
                <div className="mt-0.5 text-xs text-muted-foreground">{l}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Features */}
        <section id="features" className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="mb-12 text-center">
            <h2 className="text-3xl font-bold tracking-tight">Everything GA does that you actually use</h2>
            <p className="mx-auto mt-3 max-w-2xl text-muted-foreground">
              Built around the reports teams open every day — not the 120-menu maze.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f) => (
              <div key={f.title} className="rounded-xl border bg-card p-5 transition-shadow hover:shadow-md">
                <span className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60">
                  <f.icon className="h-4.5 w-4.5" />
                </span>
                <h3 className="text-sm font-semibold">{f.title}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{f.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Comparison */}
        <section id="compare" className="border-y bg-muted/30">
          <div className="mx-auto max-w-4xl px-4 py-20 sm:px-6">
            <h2 className="text-center text-3xl font-bold tracking-tight">Switching from Google Analytics?</h2>
            <p className="mx-auto mt-3 max-w-xl text-center text-muted-foreground">
              Keep the insights. Drop the complexity, the cookies and the data pipeline.
            </p>
            <div className="mt-10 overflow-hidden rounded-2xl border bg-card">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left">
                    <th className="px-5 py-3.5 font-medium text-muted-foreground"> </th>
                    <th className="px-5 py-3.5 font-semibold text-emerald-700 dark:text-emerald-400">OpenAnalytics</th>
                    <th className="px-5 py-3.5 font-medium text-muted-foreground">Google Analytics 4</th>
                  </tr>
                </thead>
                <tbody>
                  {COMPARISON.map((row) => (
                    <tr key={row.label} className="border-b last:border-0">
                      <td className="px-5 py-3 text-muted-foreground">{row.label}</td>
                      <td className="px-5 py-3 font-medium">
                        <span className="mr-1.5 inline-flex items-center gap-1">
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        </span>
                        {row.oa}
                      </td>
                      <td className="px-5 py-3 text-muted-foreground">{row.ga}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="mb-12 text-center">
            <h2 className="text-3xl font-bold tracking-tight">Up and running in three steps</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {[
              ["1", "Add your website", "Create an account and enter your domain. No credit card, no config files."],
              ["2", "Paste one line", "Drop the snippet into your site's <head>. It weighs about a kilobyte and never sets cookies."],
              ["3", "Watch the numbers", "Pageviews, sources and conversions appear in your dashboard in near realtime."],
            ].map(([n, title, text]) => (
              <div key={n} className="rounded-xl border bg-card p-6">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-sm font-semibold text-white">
                  {n}
                </span>
                <h3 className="mt-4 text-sm font-semibold">{title}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Final CTA */}
        <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
          <div className="rounded-2xl bg-emerald-600 px-6 py-12 text-center text-white sm:px-12">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">See your own traffic in 2 minutes</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-emerald-50">
              Paste one line of code, refresh your site, watch the numbers appear.
            </p>
            <Button
              size="lg" variant="secondary" className="mt-6"
              onClick={onGetStarted}
            >
              Create your account <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </section>
      </main>

      {/* Minimal footer */}
      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-muted-foreground sm:flex-row sm:px-6">
          <div className="flex items-center gap-1.5">
            <span className="flex h-4.5 w-4.5 items-center justify-center rounded bg-emerald-600 text-white">
              <BarChart3 className="h-2.5 w-2.5" />
            </span>
            <span className="font-medium text-foreground">OpenAnalytics</span>
            <span>© 2026</span>
          </div>
          <nav className="flex items-center gap-5" aria-label="Footer">
            <a href="#" className="hover:text-foreground">Privacy</a>
            <a href="#" className="hover:text-foreground">Terms</a>
            <a href="#" className="hover:text-foreground">Status</a>
            <a href="#" className="hover:text-foreground">Contact</a>
            {zipAvailable && (
              <a
                href="/api/download-source"
                onClick={(e) => {
                  // If the sandboxed frame blocks downloads, fall back to a new tab.
                  e.preventDefault();
                  const w = window.open("/api/download-source", "_blank", "noopener");
                  if (!w) window.location.href = "/api/download-source";
                }}
                className="font-medium text-foreground hover:text-emerald-600"
              >
                Download source (.zip)
              </a>
            )}
          </nav>
        </div>
      </footer>
    </div>
  );
}
