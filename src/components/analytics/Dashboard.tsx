"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  BarChart3, CalendarDays, Globe2, LineChart, LogOut, Monitor, MousePointerClick,
  Radio, Settings as SettingsIcon, Target, X, Zap,
} from "lucide-react";
import KpiCards from "./KpiCards";
import TimeseriesChart from "./TimeseriesChart";
import BreakdownCard, { type PanelRow } from "./BreakdownCard";
import RealtimePanel from "./RealtimePanel";
import SettingsView from "./Settings";
import {
  api, COUNTRY_NAMES, countryFlag, FILTER_LABELS, formatNumber, PERIODS, sendTestVisit,
  type Filters, type Site, type StatsResponse, type PeriodKey,
} from "./types";

interface Props {
  sites: Site[];
  currentSite: Site | null;
  onSiteChange: (domain: string) => void;
  onSitesChanged: () => void;
  onSignOut: () => void;
}

const PERIOD_LABELS: Record<string, string> = Object.fromEntries(PERIODS.map((p) => [p.key, p.label]));

export default function Dashboard({ sites, currentSite, onSiteChange, onSitesChanged, onSignOut }: Props) {
  const [period, setPeriod] = useState<PeriodKey>("30d");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [customOpen, setCustomOpen] = useState(false);
  const [filters, setFilters] = useState<Filters>({});
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showRealtime, setShowRealtime] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [pageTab, setPageTab] = useState("pages");
  const [sourceTab, setSourceTab] = useState("sources");
  const [locationTab, setLocationTab] = useState("countries");
  const [deviceTab, setDeviceTab] = useState("browser");
  const [testSent, setTestSent] = useState(false);
  const prevPeriodRef = useRef(period);

  const query = useMemo(() => {
    const sp = new URLSearchParams();
    sp.set("site", currentSite?.domain ?? "");
    sp.set("period", period);
    if (period === "custom") {
      if (customFrom) sp.set("from", customFrom);
      if (customTo) sp.set("to", customTo);
    }
    for (const [k, v] of Object.entries(filters)) sp.set(k, v);
    return sp.toString();
  }, [currentSite?.domain, period, customFrom, customTo, filters]);

  useEffect(() => {
    if (prevPeriodRef.current !== period) {
      prevPeriodRef.current = period;
      setFilters({}); // periods reset filters for a clean view
    }
  }, [period]);

  const load = useCallback(() => {
    if (!currentSite) return;
    api<StatsResponse>(`/api/stats?${query}`)
      .then((d) => { setStats(d); setError(null); })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [query, currentSite]);

  useEffect(() => {
    setLoading(true);
    load();
    const iv = setInterval(load, 30_000);
    return () => clearInterval(iv);
  }, [load]);

  const addFilter = (key: keyof Filters, value: string) =>
    setFilters((f) => ({ ...f, [key]: value }));

  const removeFilter = (key: keyof Filters) =>
    setFilters(({ [key]: _drop, ...rest }) => rest);

  const activeFilters = Object.entries(filters);

  const periodLabel =
    period === "custom" && customFrom
      ? `${customFrom} → ${customTo || "now"}`
      : PERIOD_LABELS[period] ?? period;

  const d = stats?.breakdowns;

  // ---------- panel row builders ----------
  const pageRows: PanelRow[] = useMemo(() => {
    if (!d) return [];
    if (pageTab === "pages")
      return d.pages.map((p) => ({ name: p.name, display: p.name, count: p.visitors, selectable: true }));
    if (pageTab === "entry")
      return d.entryPages.map((p) => ({ name: p.name, display: p.name, count: p.visits, selectable: true }));
    return d.exitPages.map((p) => ({ name: p.name, display: p.name, count: p.visits, selectable: true }));
  }, [d, pageTab]);

  const sourceRows: PanelRow[] = useMemo(() => {
    if (!d) return [];
    if (sourceTab === "sources")
      return d.sources.map((s) => ({ name: s.name, display: s.name, count: s.visitors, selectable: true }));
    if (sourceTab === "utm_source")
      return d.utmSources.map((s) => ({ name: s.name, display: s.name, count: s.visitors, selectable: true }));
    if (sourceTab === "utm_medium")
      return d.utmMediums.map((s) => ({ name: s.name, display: s.name, count: s.visitors, selectable: true }));
    return d.utmCampaigns.map((s) => ({ name: s.name, display: s.name, count: s.visitors, selectable: true }));
  }, [d, sourceTab]);

  const locationRows: PanelRow[] = useMemo(() => {
    if (!d) return [];
    if (locationTab === "countries")
      return d.countries.map((c) => ({
        name: c.name, display: COUNTRY_NAMES[c.name] ?? c.name, count: c.visitors,
        flag: countryFlag(c.name), selectable: true,
      }));
    return d.cities.map((c) => ({
      name: c.name, display: c.name, count: c.visitors,
      flag: c.country ? countryFlag(c.country) : undefined, selectable: true,
    }));
  }, [d, locationTab]);

  const deviceRows: PanelRow[] = useMemo(() => {
    if (!d) return [];
    if (deviceTab === "browser") return d.browsers.map((x) => ({ name: x.name, display: x.name, count: x.visitors, selectable: true }));
    if (deviceTab === "os") return d.os.map((x) => ({ name: x.name, display: x.name, count: x.visitors, selectable: true }));
    if (deviceTab === "device") return d.devices.map((x) => ({ name: x.name, display: x.name, count: x.visitors, selectable: true }));
    return d.screens.map((x) => ({ name: x.name, display: x.name, count: x.visitors, selectable: true }));
  }, [d, deviceTab]);

  const onSelectFor = (tab: string): ((name: string) => void) | undefined => {
    const map: Record<string, keyof Filters> = {
      pages: "page", entry: "page", exit: "page",
      sources: "source", utm_source: "utmSource", utm_medium: "utmMedium", utm_campaign: "utmCampaign",
      countries: "country", cities: "city",
      browser: "browser", os: "os", device: "device", screen: "screen",
    };
    const key = map[tab];
    return key ? (name) => addFilter(key, name) : undefined;
  };

  // ---------- settings view ----------
  if (showSettings) {
    return (
      <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
        <SettingsView
          sites={sites}
          currentSite={currentSite}
          onSiteChange={onSiteChange}
          onSitesChanged={onSitesChanged}
          onBack={() => setShowSettings(false)}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <Select value={currentSite?.domain ?? ""} onValueChange={onSiteChange}>
          <SelectTrigger className="w-[13.5rem] font-medium" aria-label="Select website">
            <Globe2 className="mr-1.5 h-4 w-4 text-muted-foreground" />
            <SelectValue placeholder="Website" />
          </SelectTrigger>
          <SelectContent>
            {sites.map((s) => (
              <SelectItem key={s.id} value={s.domain}>{s.domain}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="hidden h-6 w-px bg-border sm:block" />

        <div className="flex flex-1 flex-wrap items-center gap-1">
          {PERIODS.map((p) => (
            <button
              key={p.key}
              onClick={() => setPeriod(p.key)}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                period === p.key ? "bg-emerald-600 text-white" : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {p.label}
            </button>
          ))}
          <Popover open={customOpen} onOpenChange={setCustomOpen}>
            <PopoverTrigger asChild>
              <button
                className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  period === "custom" ? "bg-emerald-600 text-white" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <CalendarDays className="h-3.5 w-3.5" /> Custom
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-72" align="start">
              <p className="mb-2 text-xs font-medium text-muted-foreground">Custom date range (UTC)</p>
              <div className="flex items-center gap-2">
                <input
                  type="date" value={customFrom} aria-label="From date"
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="w-full rounded-md border bg-transparent px-2 py-1.5 text-sm"
                />
                <span className="text-muted-foreground">→</span>
                <input
                  type="date" value={customTo} aria-label="To date"
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="w-full rounded-md border bg-transparent px-2 py-1.5 text-sm"
                />
              </div>
              <div className="mt-3 flex justify-end gap-2">
                <Button size="sm" variant="ghost" onClick={() => setCustomOpen(false)}>Cancel</Button>
                <Button
                  size="sm" disabled={!customFrom}
                  onClick={() => { setPeriod("custom"); setCustomOpen(false); }}
                >
                  Apply
                </Button>
              </div>
            </PopoverContent>
          </Popover>
          <span className="ml-1 hidden text-xs text-muted-foreground md:inline">· {periodLabel}</span>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant={showRealtime ? "default" : "outline"}
            size="sm"
            onClick={() => setShowRealtime((v) => !v)}
          >
            <Radio className={`mr-1.5 h-3.5 w-3.5 ${showRealtime ? "" : "text-emerald-600"}`} />
            Live
          </Button>
          <Button variant="outline" size="sm" onClick={() => setShowSettings(true)}>
            <SettingsIcon className="mr-1.5 h-3.5 w-3.5" /> Settings
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onSignOut} aria-label="Sign out">
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Filter chips */}
      {activeFilters.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">Filters:</span>
          {activeFilters.map(([k, v]) => (
            <span
              key={k}
              className="inline-flex items-center gap-1 rounded-full border bg-emerald-50 py-1 pl-2.5 pr-1 text-xs font-medium text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200"
            >
              {FILTER_LABELS[k] ?? k}: <span className="font-semibold">{v}</span>
              <button
                onClick={() => removeFilter(k as keyof Filters)}
                className="ml-0.5 rounded-full p-0.5 hover:bg-emerald-200/60 dark:hover:bg-emerald-900"
                aria-label={`Remove filter ${k}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
          <button
            onClick={() => setFilters({})}
            className="text-xs text-muted-foreground underline-offset-2 hover:underline"
          >
            Clear all
          </button>
        </div>
      )}

      {error && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-400">
          {error}
        </div>
      )}

      {/* Waiting for first data */}
      {currentSite && !loading && stats && stats.kpis.pageviews.value === 0 && currentSite.lastEventAt == null && (
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5 dark:border-amber-900 dark:bg-amber-950/30">
          <p className="text-sm font-medium text-amber-900 dark:text-amber-200">
            No visits received from {currentSite.domain} yet
          </p>
          <p className="mt-1 text-xs leading-relaxed text-amber-800/90 dark:text-amber-300/90">
            {testSent
              ? "Test visit sent. Give it a few seconds, then check the Live panel or refresh."
              : "Your 30-day window only counts visits that arrive while the tracking snippet is live on your site. Make sure the snippet is pasted into the <head> of " + currentSite.domain + " and deployed, then open the site in a new tab."}
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                sendTestVisit(currentSite.domain);
                setTestSent(true);
                setTimeout(() => { load(); onSitesChanged(); }, 1500);
              }}
            >
              <Zap className="mr-1.5 h-3.5 w-3.5 text-amber-600" />
              {testSent ? "Send another test visit" : "Send test visit"}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setShowSettings(true)}>
              View tracking snippet
            </Button>
          </div>
        </div>
      )}

      {/* Realtime */}
      {showRealtime && currentSite && (
        <div className="mt-4">
          <RealtimePanel siteDomain={currentSite.domain} />
        </div>
      )}

      {/* KPIs */}
      <div className="mt-4">
        <KpiCards
          kpis={stats?.kpis ?? {
            visitors: { value: 0, change: 0 },
            pageviews: { value: 0, change: 0 },
            bounceRate: { value: 0, change: 0 },
            visitDuration: { value: 0, change: 0 },
            sessions: { value: 0, change: 0 },
          }}
          loading={loading || !stats}
        />
      </div>

      {/* Chart */}
      <div className="mt-4">
        {stats ? (
          <TimeseriesChart
            timeseries={stats.timeseries}
            granularity={stats.period.granularity}
            start={stats.period.start}
            end={stats.period.end}
          />
        ) : (
          <div className="h-80 animate-pulse rounded-xl border bg-card" />
        )}
      </div>

      {/* Breakdown grid */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <BreakdownCard
          title="Content" icon={LineChart}
          tabs={[
            { key: "pages", label: "Top pages" },
            { key: "entry", label: "Entry pages" },
            { key: "exit", label: "Exit pages" },
          ]}
          activeTab={pageTab}
          onTabChange={setPageTab}
          rows={pageRows}
          onSelect={onSelectFor(pageTab)}
          loading={loading || !d}
        />
        <BreakdownCard
          title="Traffic sources" icon={Zap}
          tabs={[
            { key: "sources", label: "Sources" },
            { key: "utm_source", label: "UTM source" },
            { key: "utm_medium", label: "Medium" },
            { key: "utm_campaign", label: "Campaign" },
          ]}
          activeTab={sourceTab}
          onTabChange={setSourceTab}
          rows={sourceRows}
          onSelect={onSelectFor(sourceTab)}
          loading={loading || !d}
        />
        <BreakdownCard
          title="Location" icon={Globe2}
          tabs={[
            { key: "countries", label: "Countries" },
            { key: "cities", label: "Cities" },
          ]}
          activeTab={locationTab}
          onTabChange={setLocationTab}
          rows={locationRows}
          onSelect={onSelectFor(locationTab)}
          loading={loading || !d}
        />
        <BreakdownCard
          title="Devices" icon={Monitor}
          tabs={[
            { key: "browser", label: "Browser" },
            { key: "os", label: "OS" },
            { key: "device", label: "Type" },
            { key: "screen", label: "Screen" },
          ]}
          activeTab={deviceTab}
          onTabChange={setDeviceTab}
          rows={deviceRows}
          onSelect={onSelectFor(deviceTab)}
          loading={loading || !d}
        />
        <BreakdownCard
          title="Custom events" icon={MousePointerClick}
          rows={(d?.events ?? []).map((e) => ({
            name: e.name, display: e.name, count: e.count, selectable: false,
          }))}
          metricLabel="events"
          loading={loading || !d}
        />
        <BreakdownCard
          title="Goals" icon={Target}
          rows={(d?.goals ?? []).map((g) => ({
            name: g.id, display: `${g.name} · ${g.rate}%`, count: g.conversions, selectable: false,
          }))}
          metricLabel="conversions"
          loading={loading || !d}
        />
      </div>

      <p className="mt-6 flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
        <BarChart3 className="h-3 w-3" />
        Numbers refresh automatically every 30 seconds. Click any row to filter the whole dashboard.
        {stats && ` · Period total ${formatNumber(stats.kpis.pageviews.value)} pageviews`}
      </p>
    </div>
  );
}
